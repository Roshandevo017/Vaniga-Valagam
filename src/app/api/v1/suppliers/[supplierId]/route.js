import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import {
  canAccessSupplierForSession,
  findDuplicateSupplier,
  getSupplierById,
  getSupplierPermissionsForSession,
  updateSupplierById,
  validateSupplierBranchScope,
  validateSupplierUpdatePayload,
} from "@/lib/supplier/service";

export async function GET(_request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getSupplierPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view supplier details.", 403);
  }

  const { supplierId } = await context.params;
  if (!isValidUuid(supplierId)) {
    return apiError("VALIDATION_ERROR", "Invalid supplier ID format.", 422);
  }

  try {
    const supplier = await getSupplierById(supplierId);
    if (!supplier) {
      return apiError("NOT_FOUND", "Supplier not found.", 404);
    }
    if (!canAccessSupplierForSession(session, supplier)) {
      return apiError("FORBIDDEN", "You do not have access to this supplier.", 403);
    }

    const poData = await executeAdminGraphql(
      `query GetSupplierPurchaseHistory($businessId: UUID!, $supplierId: UUID!) {
        purchaseOrders(
          where: { _and: [{ businessId: { eq: $businessId } }, { supplierId: { eq: $supplierId } }] }
          orderBy: [{ createdAt: DESC }]
          limit: 50
        ) {
          id purchaseNumber referenceNumber branchId status paymentStatus totalAmount paidAmount createdAt
          branch { id name }
        }
      }`,
      { businessId: session.business.id, supplierId }
    ).catch(() => null);
    const allowedBranches = new Set((session.authorizedBranches || []).map((b) => b.id));
    const purchaseHistory = (poData?.purchaseOrders || []).filter(
      (po) => perms.isBusinessWide || allowedBranches.has(po.branchId)
    );

    return apiSuccess({
      supplier,
      purchaseHistory,
      permissions: perms,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to load supplier details.", 503);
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

  const perms = getSupplierPermissionsForSession(session);
  if (!perms.canWrite) {
    return apiError("FORBIDDEN", "You do not have permission to update suppliers.", 403);
  }

  const { supplierId } = await context.params;
  if (!isValidUuid(supplierId)) {
    return apiError("VALIDATION_ERROR", "Invalid supplier ID format.", 422);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  try {
    const existing = await getSupplierById(supplierId);
    if (!existing) {
      return apiError("NOT_FOUND", "Supplier not found.", 404);
    }
    if (!canAccessSupplierForSession(session, existing)) {
      return apiError("FORBIDDEN", "You do not have access to modify this supplier.", 403);
    }

    const validation = validateSupplierUpdatePayload(body, existing);
    if (!validation.valid) {
      return apiError("VALIDATION_ERROR", validation.message, 422);
    }

    if (!perms.isBusinessWide && validation.data.branchId) {
      const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
      if (!allowed.has(validation.data.branchId)) {
        return apiError(
          "FORBIDDEN",
          "You can only assign suppliers to your authorized branch.",
          403
        );
      }
    }

    const branchCheck = await validateSupplierBranchScope(
      session.business.id,
      validation.data.branchId
    );
    if (!branchCheck.ok) {
      return apiError("FORBIDDEN", branchCheck.message, branchCheck.status);
    }

    const dup = await findDuplicateSupplier(
      session.business.id,
      validation.data.phone,
      validation.data.email,
      existing.id
    );
    if (dup.duplicate) {
      return apiError("CONFLICT", dup.message, 409);
    }

    const updated = await updateSupplierById(existing.id, validation.data);
    return apiSuccess({ supplier: updated, permissions: perms });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to update supplier.", 503);
  }
}
