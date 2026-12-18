import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import { getCustomerPurchaseHistory } from "@/lib/crm/online-history";
import { parseCustomerPreferencesAndAddresses } from "@/lib/shop/address-book";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  canAccessCustomerForSession,
  findDuplicateCustomer,
  getCustomerById,
  getCustomerPermissionsForSession,
  updateCustomerById,
  validateCustomerBranchScope,
  validateCustomerUpdatePayload,
} from "@/lib/crm/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getCustomerPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view customer details.", 403);
  }

  const { customerId } = await context.params;
  if (!isValidUuid(customerId)) {
    return apiError("VALIDATION_ERROR", "Invalid customer ID format.", 422);
  }

  try {
    const customer = await getCustomerById(customerId);
    if (!customer) {
      return apiError("NOT_FOUND", "Customer not found.", 404);
    }
    if (!canAccessCustomerForSession(session, customer)) {
      return apiError("FORBIDDEN", "You do not have access to this customer.", 403);
    }

    const purchaseHistory = await getCustomerPurchaseHistory(session, customerId);
    const { addresses: savedAddresses } = parseCustomerPreferencesAndAddresses(
      customer.communicationPreferencesJson,
      customer
    );
    const defaultAddress = savedAddresses.find((a) => a.isDefault) || savedAddresses[0] || null;
    const firstPurchaseAt =
      purchaseHistory.length > 0
        ? purchaseHistory[purchaseHistory.length - 1]?.soldAt || null
        : null;

    return apiSuccess({
      customer,
      savedAddresses,
      defaultAddress,
      firstPurchaseAt,
      purchaseHistory,
      activityHistory: [
        {
          id: `created-${customer.id}`,
          type: "PROFILE_CREATED",
          title: "Customer profile created",
          timestamp: customer.createdAt,
        },
      ],
      permissions: perms,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load customer profile.", 503);
  }
}

export async function PATCH(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getCustomerPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to update customers.", 403);
  }

  const { customerId } = await context.params;
  if (!isValidUuid(customerId)) {
    return apiError("VALIDATION_ERROR", "Invalid customer ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getCustomerById(customerId);
    if (!existing) {
      return apiError("NOT_FOUND", "Customer not found.", 404);
    }
    if (!canAccessCustomerForSession(session, existing)) {
      return apiError("FORBIDDEN", "You do not have access to modify this customer.", 403);
    }

    if (body.communicationPreferences !== undefined) {
      const prefs = body.communicationPreferences;
      if (!prefs || Object.keys(body).length !== 1 || Object.keys(prefs).some(k => !["email", "sms", "orderUpdates"].includes(k)) || ["email", "sms", "orderUpdates"].some(k => typeof prefs[k] !== "boolean")) return apiError("VALIDATION_ERROR", "Invalid communication preferences.", 422);
      await executeAdminGraphql(`mutation CustomerPreferences($id: UUID!, $prefs: String!, $actor: UUID!) @transaction {
        customer_update(id: $id, data: {communicationPreferencesJson: $prefs, updatedAt_expr: "request.time"})
        platformAuditLog_insert(data: {actorUserId: $actor, action: "CUSTOMER_PREFERENCES_UPDATED", targetType: "CUSTOMER", targetId: $id, summary: "Communication preferences updated", metadataJson: $prefs})
      }`, { id: existing.id, actor: session.user.id, prefs: JSON.stringify(prefs) });
      return apiSuccess({ customer: await getCustomerById(existing.id), permissions: perms });
    }
    const validation = validateCustomerUpdatePayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (!perms.isBusinessWide && validation.data.branchId) {
      const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
      if (!allowed.has(validation.data.branchId)) {
        return apiError(
          "FORBIDDEN",
          "You can only assign customers to your authorized branch.",
          403
        );
      }
    }

    const branchCheck = await validateCustomerBranchScope(
      session.business.id,
      validation.data.branchId
    );
    if (!branchCheck.ok) {
      return apiError("FORBIDDEN", branchCheck.message, branchCheck.status);
    }

    const dup = await findDuplicateCustomer(
      session.business.id,
      validation.data.phone,
      validation.data.email,
      existing.id
    );
    if (dup.duplicate) {
      return apiError("CONFLICT", dup.message, 409);
    }

    const updated = await updateCustomerById(existing.id, validation.data);
    return apiSuccess({ customer: updated, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update customer.", 503);
  }
}
