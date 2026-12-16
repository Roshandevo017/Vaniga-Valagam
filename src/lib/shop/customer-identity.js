import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

// Resolve ownership from the authenticated provider identity, never from
// customerId/email supplied in an API body.
export async function resolveStoreCustomer(session, businessId) {
  if (!session?.authenticated || !session.user?.authUid || session.impersonation?.active) return null;
  let user;
  try {
    user = await getAdminAuth().getUser(session.user.authUid);
  } catch (err) {
    if (err?.code === "auth/user-not-found") return null;
    throw err;
  }
  const email = user.emailVerified ? String(user.email || "").trim().toLowerCase() : "";
  const phone = String(user.phoneNumber || "").trim();

  const varDefs = ["$businessId: UUID!"];
  const orClauses = [];
  const variables = { businessId };

  if (session.user.id) {
    varDefs.push("$userId: UUID!");
    orClauses.push("{authUserId: {eq: $userId}}");
    variables.userId = session.user.id;
  }
  if (email) {
    varDefs.push("$email: String!");
    orClauses.push("{email: {eq: $email}}");
    variables.email = email;
  }
  if (phone) {
    varDefs.push("$phone: String!");
    orClauses.push("{phone: {eq: $phone}}");
    variables.phone = phone;
  }
  if (orClauses.length === 0) return null;

  const data = await query(
    `query ResolveStoreCustomer(${varDefs.join(", ")}) {
      customers(where: {_and: [{businessId: {eq: $businessId}}, {isActive: {eq: true}}, {_or: [${orClauses.join(", ")}]}]}) { id authUserId email phone updatedAt }
    }`,
    variables
  );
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
