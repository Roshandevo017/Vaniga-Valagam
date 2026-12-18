import crypto from "node:crypto";
import { getAdminAuth } from "@/lib/firebase/admin";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

export function isPlaceholderPhone(phone) {
  return !phone || String(phone).startsWith("PENDING:");
}

export function sanitizeCustomerPhone(phone) {
  return isPlaceholderPhone(phone) ? "" : String(phone).trim();
}

export function buildPendingCustomerPhone(userId) {
  const compact = String(userId || crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
  return `PENDING:${compact}`;
}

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
  if (user.email && !user.emailVerified) {
    return null;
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
      customers(where: {_and: [{businessId: {eq: $businessId}}, {isActive: {eq: true}}, {_or: [${orClauses.join(", ")}]}]}) { id authUserId email phone fullName updatedAt }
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

/**
 * Ensures a centralized UserProfile customer is associated with a specific business
 * without duplicating the central UserProfile identity or leaking cross-business data.
 */
export async function ensureStoreCustomerAssociation({
  userId,
  authUid,
  businessId,
  branchId = null,
  fullName = "",
  email = "",
  phone = "",
}) {
  if (!userId || !businessId) return null;

  const cleanEmail = String(email || "").trim().toLowerCase() || null;
  const cleanPhone = sanitizeCustomerPhone(phone);

  // 1. Check if already linked by authUserId or verified email/phone for this business
  const varDefs = ["$businessId: UUID!", "$userId: UUID!"];
  const orClauses = ["{authUserId: {eq: $userId}}"];
  const variables = { businessId, userId };
  if (cleanEmail) {
    varDefs.push("$email: String!");
    orClauses.push("{email: {eq: $email}}");
    variables.email = cleanEmail;
  }
  if (cleanPhone) {
    varDefs.push("$phone: String!");
    orClauses.push("{phone: {eq: $phone}}");
    variables.phone = cleanPhone;
  }

  const existing = await query(
    `query FindStoreCustomerAssoc(${varDefs.join(", ")}) {
      customers(where: {_and: [{businessId: {eq: $businessId}}, {_or: [${orClauses.join(", ")}]}]}, limit: 2) {
        id authUserId email phone fullName isActive updatedAt
      }
    }`,
    variables
  );

  const match =
    (existing?.customers || []).find((c) => c.authUserId === userId) ||
    (existing?.customers || [])[0] ||
    null;

  if (match) {
    if (!match.authUserId) {
      await query(
        `mutation LinkCustomerToAuth($id: UUID!, $businessId: UUID!, $userId: UUID!, $previous: Timestamp!) @transaction {
          customer_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {authUserId: $userId, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Customer changed.")
          platformAuditLog_insert(data: {actorUserId: $userId, action: "CUSTOMER_AUTH_LINKED", targetType: "CUSTOMER", targetId: $id, summary: "Linked customer record to centralized identity"})
        }`,
        { id: match.id, businessId, userId, previous: match.updatedAt }
      ).catch(() => null);
    }
    return match;
  }

  const customerId = crypto.randomUUID();
  const safeName = String(fullName || cleanEmail?.split("@")[0] || "Customer").trim().slice(0, 120);
  const safePhone = cleanPhone ? cleanPhone.slice(0, 30) : buildPendingCustomerPhone(userId);

  try {
    await query(
      `mutation InsertStoreCustomerAssoc(
        $id: UUID!,
        $businessId: UUID!,
        $branchId: UUID,
        $authUserId: UUID!,
        $fullName: String!,
        $phone: String!,
        $email: String
      ) @transaction {
        customer_insert(data: {
          id: $id,
          businessId: $businessId,
          branchId: $branchId,
          authUserId: $authUserId,
          fullName: $fullName,
          phone: $phone,
          email: $email,
          segment: "NEW",
          loyaltyTier: "BRONZE",
          loyaltyPoints: 0,
          isActive: true
        })
        platformAuditLog_insert(data: {
          actorUserId: $authUserId,
          action: "CUSTOMER_BUSINESS_ASSOCIATED",
          targetType: "CUSTOMER",
          targetId: $id,
          summary: "Customer associated with storefront business"
        })
      }`,
      {
        id: customerId,
        businessId,
        branchId: branchId || null,
        authUserId: userId,
        fullName: safeName,
        phone: safePhone,
        email: cleanEmail,
      }
    );
    return {
      id: customerId,
      authUserId: userId,
      email: cleanEmail,
      phone: safePhone,
      fullName: safeName,
      isActive: true,
    };
  } catch {
    // Handle concurrent creation race gracefully by re-querying
    const retry = await query(
      `query RetryFindStoreCustomerAssoc($businessId: UUID!, $userId: UUID!) {
        customers(where: {businessId: {eq: $businessId}, authUserId: {eq: $userId}}, limit: 1) {
          id authUserId email phone fullName isActive
        }
      }`,
      { businessId, userId }
    ).catch(() => null);
    return retry?.customers?.[0] || null;
  }
}
