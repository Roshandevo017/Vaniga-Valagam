import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

// Resolve ownership from the authenticated provider identity, never from
// customerId/email supplied in an API body.
export async function resolveStoreCustomer(session, businessId) {
  if (!session?.authenticated || !session.user?.authUid || session.impersonation?.active) return null;
  const user = await getAdminAuth().getUser(session.user.authUid);
  const email = user.emailVerified ? String(user.email || "").toLowerCase() : "";
  const phone = user.phoneNumber || "";
  const data = await query(`query ResolveStoreCustomer($businessId: UUID!, $userId: UUID!, $email: String!, $phone: String!) {
    customers(where: {businessId: {eq: $businessId}, isActive: {eq: true}, _or: [{authUserId: {eq: $userId}}, {email: {eq: $email}}, {phone: {eq: $phone}}]}) { id authUserId email phone updatedAt }
  }`, { businessId, userId: session.user.id, email, phone });
  const matches = (data.customers || []).filter(c => c.authUserId === session.user.id || (!c.authUserId && ((email && c.email?.toLowerCase() === email) || (phone && c.phone === phone))));
  if (matches.length !== 1) return null;
  if (!matches[0].authUserId) {
    await query(`mutation LinkVerifiedStoreCustomer($id: UUID!, $businessId: UUID!, $userId: UUID!, $previous: Timestamp!) @transaction {
      customer_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {authUserId: $userId, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Customer changed. Retry.")
      platformAuditLog_insert(data: {actorUserId: $userId, action: "CUSTOMER_AUTH_LINKED", targetType: "CUSTOMER", targetId: $id, summary: "Existing customer linked using verified authentication identity"})
    }`, { id: matches[0].id, businessId, userId: session.user.id, previous: matches[0].updatedAt });
  }
  return matches[0];
}
