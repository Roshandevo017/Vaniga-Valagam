import { ROLE_PRIORITY, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

export const NOTIFICATION_TYPES = [
  "LOW_STOCK",
  "PURCHASE",
  "SALE",
  "EMPLOYEE",
  "BUSINESS",
];

export const TYPE_TO_PREF_FIELD = {
  LOW_STOCK: "inAppLowStock",
  PURCHASE: "inAppPurchases",
  SALE: "inAppSales",
  EMPLOYEE: "inAppEmployees",
  BUSINESS: "inAppBusiness",
};

export function getAllowedNotificationTypesForRole(role) {
  if (role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN) {
    return ["LOW_STOCK", "PURCHASE", "SALE", "EMPLOYEE", "BUSINESS"];
  }
  if (role === USER_ROLES.BRANCH_MANAGER) {
    return ["LOW_STOCK", "PURCHASE", "SALE", "EMPLOYEE"];
  }
  if (
    role === USER_ROLES.CASHIER ||
    role === USER_ROLES.SALES_STAFF ||
    role === USER_ROLES.EMPLOYEE
  ) {
    return ["LOW_STOCK", "SALE"];
  }
  return [];
}

const Q_LIST_USER_NOTIFICATIONS = `
  query ListUserNotifications($recipientUserId: UUID!, $businessId: UUID!) {
    notifications(
      where: {
        _and: [
          { recipientUserId: { eq: $recipientUserId } },
          { businessId: { eq: $businessId } }
        ]
      }
    ) {
      id
      businessId
      branchId
      recipientUserId
      type
      title
      message
      referenceType
      referenceId
      actionUrl
      isRead
      readAt
      createdAt
      branch {
        id
        code
        name
      }
    }
  }
`;

const Q_LIST_SUPER_ADMIN_NOTIFICATIONS = `
  query ListSuperAdminNotifications($recipientUserId: UUID!) {
    notifications(where: { recipientUserId: { eq: $recipientUserId } }) {
      id
      businessId
      branchId
      recipientUserId
      type
      title
      message
      referenceType
      referenceId
      actionUrl
      isRead
      readAt
      createdAt
    }
  }
`;

const globalForNotif = globalThis;
if (!globalForNotif.__vvNotifEventDedup) {
  globalForNotif.__vvNotifEventDedup = new Map();
}

function shouldSkipDuplicateNotification(dedupKey) {
  if (!dedupKey) return false;
  const store = globalForNotif.__vvNotifEventDedup;
  const now = Date.now();
  const prev = store.get(dedupKey);
  if (prev && prev > now) return true;
  if (store.size >= 1000) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(dedupKey, now + 30_000);
  return false;
}

const Q_GET_NOTIFICATION_BY_ID = `
  query GetNotificationById($id: UUID!) {
    notification(id: $id) {
      id
      businessId
      branchId
      recipientUserId
      type
      title
      message
      referenceType
      referenceId
      actionUrl
      isRead
      readAt
      createdAt
      branch {
        id
        code
        name
      }
    }
  }
`;

const Q_GET_USER_PREFERENCE = `
  query GetUserNotificationPreference($userId: UUID!, $businessId: UUID!) {
    notificationPreferences(
      where: {
        _and: [
          { userId: { eq: $userId } },
          { businessId: { eq: $businessId } }
        ]
      }
      limit: 1
    ) {
      id
      businessId
      userId
      inAppLowStock
      inAppPurchases
      inAppSales
      inAppEmployees
      inAppBusiness
      updatedAt
    }
  }
`;

const Q_BUSINESS_RECIPIENTS = `
  query GetBusinessNotificationRecipients($businessId: UUID!) {
    businessMemberships(where: { businessId: { eq: $businessId } }) {
      id
      userId
      branchId
      status
      isActive
      user {
        id
        isActive
      }
    }
    userRoles(where: { businessId: { eq: $businessId } }) {
      membershipId
      branchId
      role {
        code
      }
    }
    notificationPreferences(where: { businessId: { eq: $businessId } }) {
      userId
      inAppLowStock
      inAppPurchases
      inAppSales
      inAppEmployees
      inAppBusiness
    }
  }
`;

const M_INSERT_NOTIFICATION = `
  mutation InsertNotification(
    $businessId: UUID
    $branchId: UUID
    $recipientUserId: UUID!
    $type: String!
    $title: String!
    $message: String!
    $referenceType: String
    $referenceId: UUID
    $actionUrl: String
  ) {
    notification_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        recipientUserId: $recipientUserId
        type: $type
        title: $title
        message: $message
        referenceType: $referenceType
        referenceId: $referenceId
        actionUrl: $actionUrl
        isRead: false
      }
    )
  }
`;

const M_UPDATE_NOTIFICATION_READ = `
  mutation UpdateNotificationRead($id: UUID!, $isRead: Boolean!, $readAt: Timestamp) {
    notification_update(
      id: $id
      data: {
        isRead: $isRead
        readAt: $readAt
      }
    )
  }
`;

const M_INSERT_PREFERENCE = `
  mutation InsertNotificationPreference(
    $businessId: UUID
    $userId: UUID!
    $inAppLowStock: Boolean!
    $inAppPurchases: Boolean!
    $inAppSales: Boolean!
    $inAppEmployees: Boolean!
    $inAppBusiness: Boolean!
  ) {
    notificationPreference_insert(
      data: {
        businessId: $businessId
        userId: $userId
        inAppLowStock: $inAppLowStock
        inAppPurchases: $inAppPurchases
        inAppSales: $inAppSales
        inAppEmployees: $inAppEmployees
        inAppBusiness: $inAppBusiness
      }
    )
  }
`;

const M_UPDATE_PREFERENCE = `
  mutation UpdateNotificationPreference(
    $id: UUID!
    $inAppLowStock: Boolean!
    $inAppPurchases: Boolean!
    $inAppSales: Boolean!
    $inAppEmployees: Boolean!
    $inAppBusiness: Boolean!
    $updatedAt: Timestamp!
  ) {
    notificationPreference_update(
      id: $id
      data: {
        inAppLowStock: $inAppLowStock
        inAppPurchases: $inAppPurchases
        inAppSales: $inAppSales
        inAppEmployees: $inAppEmployees
        inAppBusiness: $inAppBusiness
        updatedAt: $updatedAt
      }
    )
  }
`;

export async function listUserNotifications(
  session,
  { search = "", type = "ALL", status = "ALL", limit = null } = {}
) {
  const isSuperAdminInbox =
    session.user?.role === USER_ROLES.SUPER_ADMIN && !session.business?.id;

  const data = isSuperAdminInbox
    ? await executeAdminGraphql(Q_LIST_SUPER_ADMIN_NOTIFICATIONS, {
        recipientUserId: session.user.id,
      })
    : await executeAdminGraphql(Q_LIST_USER_NOTIFICATIONS, {
        recipientUserId: session.user.id,
        businessId: session.business.id,
      });

  const scopedRows = isSuperAdminInbox
    ? (data?.notifications || []).filter((n) => !n.businessId)
    : data?.notifications || [];

  const all = scopedRows.sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  const unreadCount = all.filter((n) => !n.isRead).length;

  let filtered = all;
  const q = String(search || "").trim().toLowerCase();
  if (q) {
    filtered = filtered.filter((n) =>
      [n.title, n.message, n.type, n.branch?.name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const normalizedType = String(type || "ALL").trim().toUpperCase();
  if (normalizedType !== "ALL" && NOTIFICATION_TYPES.includes(normalizedType)) {
    filtered = filtered.filter((n) => n.type === normalizedType);
  }

  const normalizedStatus = String(status || "ALL").trim().toUpperCase();
  if (normalizedStatus === "UNREAD") {
    filtered = filtered.filter((n) => !n.isRead);
  } else if (normalizedStatus === "READ") {
    filtered = filtered.filter((n) => n.isRead);
  }

  if (limit && Number(limit) > 0) {
    filtered = filtered.slice(0, Number(limit));
  }

  return {
    notifications: filtered,
    unreadCount,
    totalCount: all.length,
  };
}

export async function getUserNotificationById(session, notificationId) {
  if (!isValidUuid(notificationId)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid notificationId." };
  }
  const data = await executeAdminGraphql(Q_GET_NOTIFICATION_BY_ID, { id: notificationId });
  const notification = data?.notification;
  if (!notification) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Notification not found." };
  }
  const isSuperAdminInbox =
    session.user?.role === USER_ROLES.SUPER_ADMIN && !session.business?.id;
  const belongsToUser =
    notification.recipientUserId === session.user.id &&
    (isSuperAdminInbox
      ? !notification.businessId
      : notification.businessId === session.business?.id);

  if (!belongsToUser) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to access this notification.",
    };
  }
  return { ok: true, notification };
}

export async function markNotificationRead(session, notificationId, isRead = true) {
  const found = await getUserNotificationById(session, notificationId);
  if (!found.ok) return found;

  const readAt = isRead ? new Date().toISOString() : null;
  await executeAdminGraphql(M_UPDATE_NOTIFICATION_READ, {
    id: notificationId,
    isRead: Boolean(isRead),
    readAt,
  });

  return {
    ok: true,
    notification: {
      ...found.notification,
      isRead: Boolean(isRead),
      readAt,
    },
  };
}

export async function markAllNotificationsRead(session) {
  const isSuperAdminInbox =
    session.user?.role === USER_ROLES.SUPER_ADMIN && !session.business?.id;
  const data = isSuperAdminInbox
    ? await executeAdminGraphql(Q_LIST_SUPER_ADMIN_NOTIFICATIONS, {
        recipientUserId: session.user.id,
      })
    : await executeAdminGraphql(Q_LIST_USER_NOTIFICATIONS, {
        recipientUserId: session.user.id,
        businessId: session.business.id,
      });
  const scoped = isSuperAdminInbox
    ? (data?.notifications || []).filter((n) => !n.businessId)
    : data?.notifications || [];
  const unread = scoped.filter((n) => !n.isRead);
  const now = new Date().toISOString();

  await Promise.all(
    unread.map((n) =>
      executeAdminGraphql(M_UPDATE_NOTIFICATION_READ, {
        id: n.id,
        isRead: true,
        readAt: now,
      })
    )
  );

  return { ok: true, updatedCount: unread.length };
}

export async function getNotificationPreferences(session) {
  const allowedTypes = getAllowedNotificationTypesForRole(session.user.role);
  const data = await executeAdminGraphql(Q_GET_USER_PREFERENCE, {
    userId: session.user.id,
    businessId: session.business.id,
  });
  const existing = data?.notificationPreferences?.[0];

  const preferences = {
    inAppLowStock: existing ? Boolean(existing.inAppLowStock) : allowedTypes.includes("LOW_STOCK"),
    inAppPurchases: existing ? Boolean(existing.inAppPurchases) : allowedTypes.includes("PURCHASE"),
    inAppSales: existing ? Boolean(existing.inAppSales) : allowedTypes.includes("SALE"),
    inAppEmployees: existing ? Boolean(existing.inAppEmployees) : allowedTypes.includes("EMPLOYEE"),
    inAppBusiness: existing ? Boolean(existing.inAppBusiness) : allowedTypes.includes("BUSINESS"),
  };

  return {
    preferences,
    allowedTypes,
  };
}

export async function updateNotificationPreferences(session, body) {
  const allowedFields = new Set([
    "inAppLowStock",
    "inAppPurchases",
    "inAppSales",
    "inAppEmployees",
    "inAppBusiness",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid preference payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowedFields.has(k));
  if (unknown.length > 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unexpected preference fields." };
  }

  const allowedTypes = getAllowedNotificationTypesForRole(session.user.role);
  for (const [type, field] of Object.entries(TYPE_TO_PREF_FIELD)) {
    if (body[field] === true && !allowedTypes.includes(type)) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: `Your role does not allow enabling ${type} notifications.`,
      };
    }
  }

  const current = await getNotificationPreferences(session);
  const next = {
    inAppLowStock:
      typeof body.inAppLowStock === "boolean"
        ? body.inAppLowStock
        : current.preferences.inAppLowStock,
    inAppPurchases:
      typeof body.inAppPurchases === "boolean"
        ? body.inAppPurchases
        : current.preferences.inAppPurchases,
    inAppSales:
      typeof body.inAppSales === "boolean"
        ? body.inAppSales
        : current.preferences.inAppSales,
    inAppEmployees:
      typeof body.inAppEmployees === "boolean"
        ? body.inAppEmployees
        : current.preferences.inAppEmployees,
    inAppBusiness:
      typeof body.inAppBusiness === "boolean"
        ? body.inAppBusiness
        : current.preferences.inAppBusiness,
  };

  const existingData = await executeAdminGraphql(Q_GET_USER_PREFERENCE, {
    userId: session.user.id,
    businessId: session.business.id,
  });
  const existing = existingData?.notificationPreferences?.[0];

  if (existing) {
    await executeAdminGraphql(M_UPDATE_PREFERENCE, {
      id: existing.id,
      ...next,
      updatedAt: new Date().toISOString(),
    });
  } else {
    await executeAdminGraphql(M_INSERT_PREFERENCE, {
      businessId: session.business.id,
      userId: session.user.id,
      ...next,
    });
  }

  return { ok: true, preferences: next, allowedTypes };
}

/**
 * Best-effort notification emitter that enforces business_id, branch access,
 * role permissions, and recipient notification preferences.
 */
export async function emitBusinessNotifications({
  businessId,
  branchId = null,
  type,
  title,
  message,
  referenceType = null,
  referenceId = null,
  actionUrl = null,
  targetUserIds = null,
  eventKey = null,
}) {
  if (!businessId || !NOTIFICATION_TYPES.includes(type)) return [];

  try {
    const data = await executeAdminGraphql(Q_BUSINESS_RECIPIENTS, { businessId });
    const memberships = (data?.businessMemberships || []).filter(
      (m) => m.isActive && m.status === "ACTIVE" && m.user?.isActive
    );
    const userRoles = data?.userRoles || [];
    const prefMap = new Map(
      (data?.notificationPreferences || []).map((p) => [p.userId, p])
    );

    const rolesByMembership = new Map();
    const branchesByMembership = new Map();
    for (const ur of userRoles) {
      if (!rolesByMembership.has(ur.membershipId)) {
        rolesByMembership.set(ur.membershipId, []);
      }
      if (ur.role?.code) rolesByMembership.get(ur.membershipId).push(ur.role.code);

      if (ur.branchId) {
        if (!branchesByMembership.has(ur.membershipId)) {
          branchesByMembership.set(ur.membershipId, new Set());
        }
        branchesByMembership.get(ur.membershipId).add(ur.branchId);
      }
    }

    const prefField = TYPE_TO_PREF_FIELD[type];
    const targetSet = Array.isArray(targetUserIds) ? new Set(targetUserIds) : null;
    const recipientIds = new Set();

    for (const m of memberships) {
      if (targetSet && !targetSet.has(m.userId)) continue;

      const roleCodes = rolesByMembership.get(m.id) || [];
      const primaryRole =
        ROLE_PRIORITY.find((r) => roleCodes.includes(r)) || USER_ROLES.EMPLOYEE;

      const allowedTypes = getAllowedNotificationTypesForRole(primaryRole);
      const isTargetedSupportTicket =
        referenceType === "SUPPORT_TICKET" && Boolean(targetSet?.has(m.userId));
      if (!allowedTypes.includes(type) && !isTargetedSupportTicket) continue;

      const isBusinessWide =
        primaryRole === USER_ROLES.BUSINESS_OWNER ||
        primaryRole === USER_ROLES.BUSINESS_ADMIN;

      if (!isBusinessWide && branchId) {
        const assignedBranches = branchesByMembership.get(m.id) || new Set();
        if (m.branchId) assignedBranches.add(m.branchId);
        if (!assignedBranches.has(branchId)) continue;
      }

      const pref = prefMap.get(m.userId);
      if (pref && prefField && pref[prefField] === false) {
        continue;
      }

      recipientIds.add(m.userId);
    }

    const created = [];
    for (const recipientUserId of recipientIds) {
      const dedupKey = eventKey ? `biz:${eventKey}:${recipientUserId}` : null;
      if (shouldSkipDuplicateNotification(dedupKey)) continue;
      const res = await executeAdminGraphql(M_INSERT_NOTIFICATION, {
        businessId,
        branchId: branchId || null,
        recipientUserId,
        type,
        title: String(title).slice(0, 160),
        message: String(message).slice(0, 500),
        referenceType,
        referenceId,
        actionUrl,
      });
      if (res?.notification_insert?.id) {
        created.push(res.notification_insert.id);
      }
    }
    return created;
  } catch (err) {
    console.error("emitBusinessNotifications failed (non-blocking):", err);
    return [];
  }
}

const Q_SUPER_ADMIN_RECIPIENTS = `
  query GetSuperAdminNotificationRecipients {
    userProfiles(where: { isActive: { eq: true } }) {
      id
      isSuperAdmin
      isPlatformAdmin
    }
  }
`;

export async function emitSuperAdminNotifications({
  title,
  message,
  referenceType = "SUPPORT_TICKET",
  referenceId = null,
  actionUrl = "/admin/support",
  eventKey = null,
}) {
  try {
    const data = await executeAdminGraphql(Q_SUPER_ADMIN_RECIPIENTS, {});
    const admins = (data?.userProfiles || []).filter(
      (u) => u.isSuperAdmin || u.isPlatformAdmin
    );
    const recipientIds = new Set(admins.map((a) => a.id).filter(Boolean));
    const created = [];
    for (const recipientUserId of recipientIds) {
      const dedupKey = eventKey ? `admin:${eventKey}:${recipientUserId}` : null;
      if (shouldSkipDuplicateNotification(dedupKey)) continue;
      const res = await executeAdminGraphql(M_INSERT_NOTIFICATION, {
        businessId: null,
        branchId: null,
        recipientUserId,
        type: "BUSINESS",
        title: String(title).slice(0, 160),
        message: String(message).slice(0, 500),
        referenceType,
        referenceId,
        actionUrl,
      });
      if (res?.notification_insert?.id) {
        created.push(res.notification_insert.id);
      }
    }
    return created;
  } catch (err) {
    console.error("emitSuperAdminNotifications failed (non-blocking):", err);
    return [];
  }
}
