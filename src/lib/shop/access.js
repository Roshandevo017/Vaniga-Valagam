import { resolveEffectiveBranchScope } from "@/lib/auth/session";

export function requireStoreAccess(session, permission, branchId) {
  if (!session?.authenticated || !session?.business?.id) throw Object.assign(new Error("Authentication and business context required."), { status: 401 });
  const permissions = session.user?.permissions || [];
  if (!permissions.includes("*") && !permissions.includes(permission)) {
    throw Object.assign(new Error("Permission required: " + permission), { status: 403 });
  }
  const scope = resolveEffectiveBranchScope(session);
  if (!scope.ok || (branchId && scope.restrictToAuthorized && !scope.authorizedBranchIds.includes(branchId))) throw Object.assign(new Error("Access denied for this branch."), { status: 403 });
  return scope;
}
