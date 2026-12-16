import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import { requireStoreAccess } from "./access";
import { VALID_FULFILLMENT_TRANSITIONS } from "./entitlement";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import { normalizeOperationalSettings } from "./operational-settings";

export async function transitionOnlineOrder(session, saleId, target) {
  try {
    requireStoreAccess(session, "store:orders:manage");
    const businessId = session.business.id;
    const data = await query(`query OnlineOrderTransitionContext($id: UUID!, $businessId: UUID!) {
      saleOrders(where: {id: {eq: $id}, businessId: {eq: $businessId}}, limit: 1) { id branchId transactionType fulfillmentStatus status updatedAt }
      inventoryReservations(where: {saleOrderId: {eq: $id}, businessId: {eq: $businessId}}) { id branchId productId quantity status }
      inventoryItems(where: {businessId: {eq: $businessId}}) { id branchId productId quantityOnHand reservedQuantity }
      onlineShops(where: {businessId: {eq: $businessId}}, limit: 1) { deliveryConfigJson }
    }`, { id: saleId, businessId });
    const order = data.saleOrders?.[0];
    if (!order || order.transactionType !== "ONLINE_SHOP") return { ok: false, status: 404, code: "NOT_FOUND", message: "Online order not found." };
    requireStoreAccess(session, "store:orders:manage", order.branchId);
    const current = order.fulfillmentStatus || "PENDING";
    let deliveryConfig = {};
    try {
      deliveryConfig = JSON.parse(data.onlineShops?.[0]?.deliveryConfigJson || "{}");
    } catch {
      deliveryConfig = {};
    }
    const operations = normalizeOperationalSettings(deliveryConfig?.operations);
    if (target === "CANCELLED") {
      const sequence = ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED"];
      if (operations.cancellationBefore === "NEVER" || sequence.indexOf(current) >= sequence.indexOf(operations.cancellationBefore)) return { ok: false, status: 422, code: "CANCELLATION_NOT_ALLOWED", message: "Cancellation is not allowed under the store cancellation rules." };
    }
    if (!VALID_FULFILLMENT_TRANSITIONS[current]?.includes(target)) return { ok: false, status: 409, code: "INVALID_TRANSITION", message: `Cannot transition ${current} to ${target}.` };
    const variables = { id: saleId, businessId, previous: order.updatedAt, target, status: target === "CANCELLED" ? "CANCELLED" : order.status, actor: session.user.id, summary: `${current} -> ${target}` };
    const definitions = ["$id: UUID!", "$businessId: UUID!", "$previous: Timestamp!", "$target: String!", "$status: String!", "$actor: UUID!", "$summary: String!"];
    const fields = [`saleOrder_updateMany(where: {id: {eq: $id}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {fulfillmentStatus: $target, status: $status, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Order changed. Reload and retry.")`];
    if (["DELIVERED", "CANCELLED"].includes(target)) {
      const groups = new Map();
      for (const reservation of data.inventoryReservations || []) {
        if (reservation.status !== "ACTIVE") continue;
        const key = `${reservation.branchId}:${reservation.productId}`;
        const group = groups.get(key) || { quantity: 0, reservations: [], inventory: (data.inventoryItems || []).find(i => i.branchId === reservation.branchId && i.productId === reservation.productId) };
        group.quantity += reservation.quantity; group.reservations.push(reservation); groups.set(key, group);
      }
      let index = 0;
      for (const group of groups.values()) {
        const i = index++;
        const inv = group.inventory;
        if (!inv || inv.reservedQuantity < group.quantity || (target === "DELIVERED" && inv.quantityOnHand < group.quantity)) return { ok: false, status: 409, code: "INVENTORY_CONFLICT", message: "Reserved inventory is inconsistent. Reconcile before processing." };
        const after = inv.quantityOnHand - (target === "DELIVERED" ? group.quantity : 0);
        const values = { [`inventory${i}`]: ["UUID!", inv.id], [`before${i}`]: ["Int!", inv.quantityOnHand], [`reserved${i}`]: ["Int!", inv.reservedQuantity], [`after${i}`]: ["Int!", after], [`remaining${i}`]: ["Int!", inv.reservedQuantity - group.quantity], [`branch${i}`]: ["UUID!", inv.branchId], [`product${i}`]: ["UUID!", inv.productId], [`change${i}`]: ["Int!", after - inv.quantityOnHand] };
        for (const [key, [type, value]] of Object.entries(values)) { definitions.push(`$${key}: ${type}`); variables[key] = value; }
        fields.push(`inventory${i}: inventoryItem_updateMany(where: {id: {eq: $inventory${i}}, quantityOnHand: {eq: $before${i}}, reservedQuantity: {eq: $reserved${i}}}, data: {quantityOnHand: $after${i}, reservedQuantity: $remaining${i}, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Stock changed. Retry.")`);
        fields.push(`movement${i}: stockMovement_insert(data: {businessId: $businessId, branchId: $branch${i}, productId: $product${i}, userId: $actor, movementType: "${target === "DELIVERED" ? "ONLINE_SALE" : "RESERVATION_RELEASE"}", quantityChange: $change${i}, quantityBefore: $before${i}, quantityAfter: $after${i}, referenceId: $id, reason: $summary})`);
        for (let j = 0; j < group.reservations.length; j++) {
          const key = `reservation${i}_${j}`;
          definitions.push(`$${key}: UUID!`); variables[key] = group.reservations[j].id;
          fields.push(`${key}: inventoryReservation_updateMany(where: {id: {eq: $${key}}, status: {eq: "ACTIVE"}}, data: {status: "${target === "DELIVERED" ? "CONSUMED" : "RELEASED"}", updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Reservation changed. Retry.")`);
        }
      }
    }
    fields.push(`platformAuditLog_insert(data: {actorUserId: $actor, action: "ONLINE_ORDER_FULFILLMENT_UPDATED", targetType: "SALE_ORDER", targetId: $id, summary: $summary})`);
    await query(`mutation TransitionOnlineOrder(${definitions.join(",")}) @transaction { ${fields.join("\n")} }`, variables);
    await emitBusinessNotifications({ businessId, branchId: order.branchId, type: "SALE", title: "Online order updated", message: `${current} → ${target}`, referenceType: "SALE_ORDER", referenceId: saleId, actionUrl: "/dashboard/shop", eventKey: `online:${saleId}:${target}` });
    return { ok: true, status: 200, data: { id: saleId, fulfillmentStatus: target } };
  } catch (error) { return { ok: false, status: error.status || 409, code: "ORDER_UPDATE_FAILED", message: error.status ? error.message : "Order update could not commit. Reload and retry." }; }
}
