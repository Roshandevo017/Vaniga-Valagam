import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import { getSaleOrderDetail } from "@/lib/pos/service";
import { requireStoreAccess } from "./access";

export async function readOnlineOrder(session, id) {
  requireStoreAccess(session, "store:orders:manage");
  const detail = await getSaleOrderDetail(id);
  if (!detail || detail.sale.businessId !== session.business.id || detail.sale.transactionType !== "ONLINE_SHOP") throw Object.assign(new Error("Order not found."), { status: 404 });
  requireStoreAccess(session, "store:orders:manage", detail.sale.branchId);
  const history = await query(`query OnlineOrderHistory($id: UUID!) { platformAuditLogs(where: {targetId: {eq: $id}, targetType: {eq: "SALE_ORDER"}}) { id action summary createdAt } }`, { id });
  return { ...detail, history: history.platformAuditLogs || [] };
}

export async function updateOnlineOrderNotes(session, id, notes) {
  const detail = await readOnlineOrder(session, id);
  if (typeof notes !== "string" || notes.length > 255) throw Object.assign(new Error("Notes must be at most 255 characters."), { status: 422 });
  await query(`mutation OnlineOrderNotes($id: UUID!, $notes: String!, $actor: UUID!, $previous: Timestamp!) @transaction {
    saleOrder_updateMany(where: {id: {eq: $id}, updatedAt: {eq: $previous}}, data: {notes: $notes, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Order changed. Reload.")
    platformAuditLog_insert(data: {actorUserId: $actor, action: "ONLINE_ORDER_NOTES_UPDATED", targetType: "SALE_ORDER", targetId: $id, summary: $notes})
  }`, { id, notes, actor: session.user.id, previous: detail.sale.updatedAt });
  return { ok: true, status: 200, data: { id, notes } };
}

export async function assignOnlineOrderBranch(session, id, branchId) {
  const detail = await readOnlineOrder(session, id);
  requireStoreAccess(session, "store:orders:manage", branchId);
  const businessId = session.business.id;
  const data = await query(`query ReassignOnlineOrder($id: UUID!, $businessId: UUID!, $branchId: UUID!) {
    saleOrder(id: $id) { fulfillmentStatus updatedAt }
    branches(where: {businessId: {eq: $businessId}, id: {eq: $branchId}, isActive: {eq: true}}, limit: 1) { id }
    inventoryReservations(where: {businessId: {eq: $businessId}, saleOrderId: {eq: $id}, status: {eq: "ACTIVE"}}) { id branchId productId quantity }
    inventoryItems(where: {businessId: {eq: $businessId}}) { id branchId productId quantityOnHand reservedQuantity }
  }`, { id, businessId, branchId });
  if (!data.branches?.length || !["PENDING", "CONFIRMED"].includes(data.saleOrder?.fulfillmentStatus) || branchId === detail.sale.branchId) throw Object.assign(new Error("Choose a different active branch before packing starts."), { status: 422 });
  const variables = { id, businessId, branchId, previous: data.saleOrder.updatedAt, actor: session.user.id, summary: `Branch ${detail.sale.branchId} -> ${branchId}` };
  const defs = ["$id: UUID!", "$businessId: UUID!", "$branchId: UUID!", "$previous: Timestamp!", "$actor: UUID!", "$summary: String!"];
  const fields = [`saleOrder_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {branchId: $branchId, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Order changed.")`];
  const deltas = new Map();
  const add = (key, type, value) => { defs.push(`$${key}: ${type}`); variables[key] = value; };
  let n = 0;
  for (const r of data.inventoryReservations || []) {
    const old = data.inventoryItems.find(i => i.productId === r.productId && i.branchId === r.branchId);
    const next = data.inventoryItems.find(i => i.productId === r.productId && i.branchId === branchId);
    if (!old || !next) throw Object.assign(new Error("Inventory is unavailable at the selected branch."), { status: 409 });
    for (const [inv, delta] of [[old, -r.quantity], [next, r.quantity]]) { const row = deltas.get(inv.id) || { inv, delta: 0 }; row.delta += delta; deltas.set(inv.id, row); }
    add(`reservation${n}`, "UUID!", r.id);
    fields.push(`reservation${n}: inventoryReservation_updateMany(where: {id: {eq: $reservation${n}}, status: {eq: "ACTIVE"}}, data: {branchId: $branchId, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Reservation changed.")`);
    n++;
  }
  n = 0;
  for (const { inv, delta } of deltas.values()) {
    const reserved = inv.reservedQuantity + delta;
    if (reserved < 0 || reserved > inv.quantityOnHand) throw Object.assign(new Error("Insufficient stock for branch assignment."), { status: 409 });
    add(`inv${n}`, "UUID!", inv.id); add(`before${n}`, "Int!", inv.reservedQuantity); add(`stock${n}`, "Int!", inv.quantityOnHand); add(`after${n}`, "Int!", reserved);
    fields.push(`inventory${n}: inventoryItem_updateMany(where: {id: {eq: $inv${n}}, reservedQuantity: {eq: $before${n}}, quantityOnHand: {eq: $stock${n}}}, data: {reservedQuantity: $after${n}, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Inventory changed.")`);
    n++;
  }
  fields.push(`platformAuditLog_insert(data: {actorUserId: $actor, action: "ONLINE_ORDER_BRANCH_ASSIGNED", targetType: "SALE_ORDER", targetId: $id, summary: $summary})`);
  await query(`mutation AssignOnlineOrderBranch(${defs.join(",")}) @transaction { ${fields.join("\n")} }`, variables);
  return { ok: true, status: 200, data: { id, branchId } };
}
