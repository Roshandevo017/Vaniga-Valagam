import crypto from "node:crypto";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import { requireStoreAccess } from "./access";
import { domainProvider } from "./domain-provider";
import { getPlatformRootDomain } from "./domain";
import { normalizeOperationalSettings, validateOperationalSettings } from "./operational-settings";

const permissions = { reviews: "store:reviews:manage", wishlist: "reports:read", domains: "store:settings:manage", settings: "store:settings:manage" };
const fail = (message, status = 422) => { throw Object.assign(new Error(message), { status }); };
const parse = value => { try { return JSON.parse(value || "{}"); } catch { return {}; } };

export async function readStoreManagement(session, rawSection, filters = {}) {
  const section = rawSection === "operations" ? "settings" : rawSection;
  if (!Object.hasOwn(permissions, section)) fail("Unknown section.");
  const scope = requireStoreAccess(session, permissions[section]);
  const businessId = session.business.id;
  if (section === "settings") {
    const data = await query(`query StoreOperations($businessId: UUID!) {
      onlineShops(where: {businessId: {eq: $businessId}}, limit: 1) { id deliveryConfigJson }
      businesses(where: {id: {eq: $businessId}}, limit: 1) { currency }
    }`, { businessId });
    return { settings: normalizeOperationalSettings(parse(data.onlineShops?.[0]?.deliveryConfigJson).operations), currency: data.businesses?.[0]?.currency, shopId: data.onlineShops?.[0]?.id };
  }
  if (section === "domains") {
    const data = await query(`query StoreDomains($businessId: UUID!) {
      storeDomains(where: {businessId: {eq: $businessId}}) { id hostname verificationStatus sslStatus isActive isPrimary verificationToken }
      onlineShops(where: {businessId: {eq: $businessId}}, limit: 1) { slug }
    }`, { businessId });
    return { domains: (data.storeDomains || []).map(d => ({ ...d, dnsInstructions: `TXT _vaniga-verification.${d.hostname} = ${d.verificationToken}; CNAME ${d.hostname} = ${getPlatformRootDomain()}. Add this hostname to your hosting provider and enable HTTPS before activation.` })), subdomain: `${data.onlineShops?.[0]?.slug || ""}.${getPlatformRootDomain()}` };
  }
  if (section === "reviews") {
    const data = await query(`query StoreReviews($businessId: UUID!) {
      productReviews(where: {businessId: {eq: $businessId}}) { id productId rating content status businessReply reportCount createdAt updatedAt product { name } customer { branchId } }
    }`, { businessId });
    const reviews = (data.productReviews || []).filter(r => !scope.restrictToAuthorized || scope.authorizedBranchIds.includes(r.customer?.branchId)).map(({customer, ...r}) => r);
    const summaries = {};
    for (const r of reviews.filter(r => r.status === "APPROVED")) {
      const row = summaries[r.productId] ||= { product: r.product?.name, count: 0, total: 0 };
      row.count++; row.total += r.rating;
    }
    const history = reviews.length ? await query(`query ReviewModerationHistory($ids: [UUID!]!) { platformAuditLogs(where: {targetId: {in: $ids}, action: {eq: "STOREFRONT_MANAGEMENT_UPDATED"}}) { id targetId summary createdAt } }`, { ids: reviews.map(r => r.id) }) : {};
    return { reviews: reviews.map(r => ({ ...r, history: (history.platformAuditLogs || []).filter(h => h.targetId === r.id) })), summaries: Object.values(summaries).map(r => ({ product: r.product, count: r.count, rating: r.total / r.count })) };
  }
  const data = await query(`query WishlistInsights($businessId: UUID!) {
    customerWishlists(where: {businessId: {eq: $businessId}}) { customerId productId isActive createdAt customer { branchId } product { name } }
  }`, { businessId });
  const from = filters.from ? Date.parse(`${filters.from}T00:00:00Z`) : -Infinity;
  const to = filters.to ? Date.parse(`${filters.to}T23:59:59.999Z`) : Infinity;
  if (Number.isNaN(from) || Number.isNaN(to) || from > to) fail("Invalid date range.");
  const grouped = {};
  const saved = new Map();
  for (const row of data.customerWishlists || []) {
    if (scope.restrictToAuthorized && !scope.authorizedBranchIds.includes(row.customer?.branchId)) continue;
    if (Date.parse(row.createdAt) < from || Date.parse(row.createdAt) > to) continue;
    saved.set(row.customerId + ":" + row.productId, Date.parse(row.createdAt));
    const product = grouped[row.productId] ||= { productId: row.productId, product: row.product?.name, additions: 0, active: 0, purchased: 0 };
    product.additions++; if (row.isActive) product.active++;
  }
  const sales = saved.size ? await query(`query WishlistPurchases($businessId: UUID!, $products: [UUID!]!) {
    saleItems(where: {businessId: {eq: $businessId}, productId: {in: $products},
      saleOrder: {businessId: {eq: $businessId}, transactionType: {eq: "ONLINE_SHOP"}}}) {
      productId quantity quantityReturned
      saleOrder { customerId branchId soldAt status fulfillmentStatus paymentStatus }
    }
  }`, { businessId, products: Object.keys(grouped) }) : {};
  const converted = new Set();
  for (const item of sales.saleItems || []) {
    const order = item.saleOrder;
    if (!order || item.quantity <= item.quantityReturned || order.status !== "COMPLETED") continue;
    if (scope.restrictToAuthorized && !scope.authorizedBranchIds.includes(order.branchId)) continue;
    if (["CANCELLED", "RETURNED"].includes(order.fulfillmentStatus) ||
        (order.paymentStatus !== "PAID" && order.fulfillmentStatus !== "DELIVERED") ||
        order.paymentStatus === "REFUNDED") continue;
    const key = order.customerId + ":" + item.productId;
    const sold = Date.parse(order.soldAt);
    if (sold > saved.get(key) && sold <= to && !converted.has(key)) {
      converted.add(key);
      grouped[item.productId].purchased++;
    }
  }
  const conversion = saved.size ? Math.round(1000 * converted.size / saved.size) / 10 : null;
  return { products: Object.values(grouped).sort((a, b) => b.active - a.active), conversion,
    conversionNote: conversion === null ? "" : conversion + "% of first saves were followed by a later paid or delivered online order in this period. Each customer and product pair counts once." };
}

export async function writeStoreManagement(session, rawSection, body) {
  const section = rawSection === "operations" ? "settings" : rawSection;
  if (!Object.hasOwn(permissions, section) || section === "wishlist") fail("Unsupported action.");
  const scope = requireStoreAccess(session, permissions[section]);
  const businessId = session.business.id;
  const actor = session.user.id;
  let targetId;
  let mutation;
  let variables = { businessId, actor };
  let summary;
  let changes = null;
  if (section === "reviews") {
    const data = await query(`query ReviewForModeration($businessId: UUID!, $id: UUID!) {
      productReviews(where: {businessId: {eq: $businessId}, id: {eq: $id}}, limit: 1) { id status businessReply updatedAt customer { branchId } }
    }`, { businessId, id: body.id });
    const review = data.productReviews?.[0];
    if (!review) fail("Review not found.", 404);
    if (scope.restrictToAuthorized && !scope.authorizedBranchIds.includes(review.customer?.branchId)) fail("Branch access denied.", 403);
    if (body.content !== undefined || body.rating !== undefined) fail("Original feedback cannot be edited.");
    if (!["APPROVED", "REJECTED", "HIDDEN", "PENDING"].includes(body.status)) fail("Invalid moderation status.");
    const reply = String(body.businessReply || "").trim();
    if (reply.length > 2000) fail("Reply is too long.");
    if (!String(body.reason || "").trim()) fail("Moderation reason is required.");
    targetId = review.id;
    variables = { ...variables, id: targetId, status: body.status, reply, previous: review.updatedAt };
    mutation = `productReview_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {status: $status, businessReply: $reply, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Review changed. Reload and retry.")`;
    summary = `${review.status} -> ${body.status}: ${String(body.reason).slice(0, 180)}`;
    changes = { before: { status: review.status, businessReply: review.businessReply }, after: { status: body.status, businessReply: reply } };
  } else if (section === "settings") {
    const settings = validateOperationalSettings(body.settings);
    const data = await query(`query OperationsBeforeUpdate($businessId: UUID!) { onlineShops(where: {businessId: {eq: $businessId}}, limit: 1) { id deliveryConfigJson updatedAt } }`, { businessId });
    const shop = data.onlineShops?.[0];
    if (!shop) fail("Create the store first.");
    targetId = shop.id;
    variables = { ...variables, id: shop.id, config: JSON.stringify({ ...parse(shop.deliveryConfigJson), operations: settings }), previous: shop.updatedAt };
    mutation = `onlineShop_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {deliveryConfigJson: $config, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Settings changed. Reload and retry.")`;
    summary = "Updated storefront operational settings";
  } else {
    if (!body.id) {
      const hostname = String(body.hostname || "").trim().toLowerCase();
      if (hostname.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(hostname) || hostname === getPlatformRootDomain() || hostname.endsWith(`.${getPlatformRootDomain()}`)) fail("Enter a valid custom domain without a scheme or path.");
      targetId = crypto.randomUUID();
      variables = { ...variables, id: targetId, hostname, token: crypto.randomBytes(24).toString("hex") };
      mutation = `storeDomain_insert(data: {id: $id, businessId: $businessId, hostname: $hostname, verificationToken: $token})`;
      summary = `Registered domain ${hostname}; verification pending`;
    } else {
      const data = await query(`query DomainForUpdate($businessId: UUID!, $id: UUID!) { storeDomains(where: {businessId: {eq: $businessId}, id: {eq: $id}}, limit: 1) { id hostname verificationToken updatedAt } }`, { businessId, id: body.id });
      const domain = data.storeDomains?.[0];
      if (!domain) fail("Domain not found.", 404);
      const verified = await domainProvider.verify(domain);
      if (body.isActive && (!verified.routingReady || verified.verificationStatus !== "VERIFIED")) fail("Provider has not confirmed domain ownership and routing.", 409);
      targetId = domain.id;
      variables = { ...variables, id: targetId, previous: domain.updatedAt, active: Boolean(body.isActive), primary: Boolean(body.isPrimary && body.isActive), verification: verified.verificationStatus, ssl: verified.sslStatus };
      mutation = `${variables.primary ? 'clearPrimary: storeDomain_updateMany(where: {businessId: {eq: $businessId}, isPrimary: {eq: true}, id: {ne: $id}}, data: {isPrimary: false, updatedAt_expr: "request.time"})' : ''}
        storeDomain_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {isActive: $active, isPrimary: $primary, verificationStatus: $verification, sslStatus: $ssl, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Domain unavailable.")`;
      summary = `Domain ${domain.hostname}: ${verified.verificationStatus}`;
    }
  }
  // Audit and state change commit together. Feedback text is never an update input.
  const types = { businessId: "UUID!", actor: "UUID!", id: "UUID!", status: "String!", reply: "String!", previous: "Timestamp!", config: "String!", hostname: "String!", token: "String!", active: "Boolean!", primary: "Boolean!", verification: "String!", ssl: "String!" };
  const defs = Object.keys(variables).map(k => `$${k}: ${types[k]}`).join(", ");
  await query(`mutation StoreManagementUpdate(${defs}, $summary: String!, $metadata: String!) @transaction {
    ${mutation}
    platformAuditLog_insert(data: {actorUserId: $actor, action: "STOREFRONT_MANAGEMENT_UPDATED", targetType: "STOREFRONT", targetId: $id, summary: $summary, metadataJson: $metadata})
  }`, { ...variables, summary, metadata: JSON.stringify({ businessId, section, reason: body.reason || null, changes }) });
  return readStoreManagement(session, section);
}
