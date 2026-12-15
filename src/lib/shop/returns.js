import crypto from "node:crypto";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import { requireStoreAccess } from "./access";
import { normalizeOperationalSettings } from "./operational-settings";

const fail = message => { throw Object.assign(new Error(message), { status: 422 }); };
export async function readOnlineReturns(session) {
  const scope = requireStoreAccess(session, session?.user?.permissions?.includes("store:refunds:approve") ? "store:refunds:approve" : "store:orders:manage");
  const data = await query(`query OnlineReturns($businessId: UUID!) {
    saleReturns(where: {businessId: {eq: $businessId}}) { id saleOrderId refundAmount refundStatus reason itemsJson returnedAt saleOrder { branchId transactionType invoiceNumber } }
    saleOrders(where: {businessId: {eq: $businessId}, transactionType: {eq: "ONLINE_SHOP"}, fulfillmentStatus: {eq: "DELIVERED"}}) { id branchId invoiceNumber paidAmount refundedAmount }
    saleItems(where: {businessId: {eq: $businessId}}) { id saleOrderId quantity quantityReturned lineTotal product { name } }
  }`, { businessId: session.business.id });
  const allowed = id => !scope.restrictToAuthorized || scope.authorizedBranchIds.includes(id);
  const orders = (data.saleOrders || []).filter(o => allowed(o.branchId)).map(o => ({ ...o, items: (data.saleItems || []).filter(i => i.saleOrderId === o.id) }));
  return { orders, returns: (data.saleReturns || []).filter(r => r.saleOrder?.transactionType === "ONLINE_SHOP" && allowed(r.saleOrder.branchId)) };
}

export async function writeOnlineReturn(session, body) {
  requireStoreAccess(session, body.action === "request" ? "store:orders:manage" : "store:refunds:approve");
  const businessId = session.business.id;
  const data = await query(`query ReturnContext($businessId: UUID!, $saleId: UUID!) {
    saleOrders(where: {businessId: {eq: $businessId}, id: {eq: $saleId}}, limit: 1) { id branchId transactionType fulfillmentStatus paidAmount refundedAmount updatedAt soldAt }
    saleItems(where: {businessId: {eq: $businessId}, saleOrderId: {eq: $saleId}}) { id productId quantity quantityReturned lineTotal }
    saleReturns(where: {businessId: {eq: $businessId}, saleOrderId: {eq: $saleId}}) { id refundStatus itemsJson }
    inventoryItems(where: {businessId: {eq: $businessId}}) { id branchId productId quantityOnHand }
    onlineShops(where: {businessId: {eq: $businessId}}, limit: 1) { deliveryConfigJson }
  }`, { businessId, saleId: body.saleId });
  const sale = data.saleOrders?.[0];
  if (!sale || sale.transactionType !== "ONLINE_SHOP") fail("Online order not found.");
  requireStoreAccess(session, body.action === "request" ? "store:orders:manage" : "store:refunds:approve", sale.branchId);
  if (sale.fulfillmentStatus !== "DELIVERED") fail("Only delivered orders are eligible for item returns.");
  const existing = data.saleReturns?.find(r => r.id === body.id);
  if (body.action !== "request" && (!existing || existing.refundStatus !== "REQUESTED")) fail("Return request is not pending.");
  const settings = normalizeOperationalSettings(JSON.parse(data.onlineShops?.[0]?.deliveryConfigJson || "{}").operations);
  if (body.action === "request" && Date.now() - Date.parse(sale.soldAt) > settings.returnWindowDays * 86400000) fail("Return window has expired.");
  const reason = String(body.reason || "").trim();
  if (!reason || reason.length > 255) fail("A reason of 1–255 characters is required.");
  if (!["request", "approve", "reject"].includes(body.action)) fail("Invalid return action.");
  const items = body.action === "request" ? body.items : JSON.parse(existing.itemsJson);
  if (!Array.isArray(items) || !items.length || new Set(items.map(i => i.id)).size !== items.length) fail("Select distinct return items.");
  let amount = 0;
  const validated = items.map(input => {
    const item = data.saleItems.find(i => i.id === input.id);
    if (!item || !Number.isInteger(input.quantity) || input.quantity <= 0 || input.quantity > item.quantity - item.quantityReturned) fail("Invalid or already returned item quantity.");
    amount += item.lineTotal * input.quantity / item.quantity;
    return { ...item, returnQuantity: input.quantity };
  });
  amount = Math.round(amount * 100) / 100;
  if (body.action !== "reject" && amount > Math.round((sale.paidAmount - sale.refundedAmount) * 100) / 100) fail("Refund exceeds remaining collected payment.");
  const id = existing?.id || crypto.randomUUID();
  const variables = { id, businessId, saleId: sale.id, actor: session.user.id, reason, previous: sale.updatedAt };
  const defs = ["$id: UUID!", "$businessId: UUID!", "$saleId: UUID!", "$actor: UUID!", "$reason: String!", "$previous: Timestamp!"];
  const fields = [`saleOrder_updateMany(where: {id: {eq: $saleId}, businessId: {eq: $businessId}, updatedAt: {eq: $previous}}, data: {updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Order changed. Reload and retry.")`];
  const add = (key, type, value) => { defs.push(`$${key}: ${type}`); variables[key] = value; };
  if (body.action === "request") {
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(body.idempotencyKey || "")) fail("A valid idempotency key is required.");
    add("key", "String!", body.idempotencyKey); add("amount", "Float!", amount); add("items", "String!", JSON.stringify(items));
    fields.push(`saleReturn_insert(data: {id: $id, businessId: $businessId, saleOrderId: $saleId, processedByUserId: $actor, idempotencyKey: $key, refundAmount: $amount, refundMethod: "MOCK_SANDBOX", refundStatus: "REQUESTED", reason: $reason, itemsJson: $items})`);
  } else {
    fields.push(`saleReturn_updateMany(where: {id: {eq: $id}, refundStatus: {eq: "REQUESTED"}}, data: {refundStatus: "${body.action === "approve" ? "MOCK_REFUNDED" : "REJECTED"}", processedByUserId: $actor}) @check(expr: "this == 1", message: "Return already processed.")`);
    if (body.action === "approve") {
      add("totalRefund", "Float!", Math.round((sale.refundedAmount + amount) * 100) / 100); add("negativeAmount", "Float!", -amount);
      fields.push(`refund: saleOrder_update(id: $saleId, data: {refundedAmount: $totalRefund, paymentStatus: "${sale.refundedAmount + amount >= sale.paidAmount ? "REFUNDED" : "PARTIALLY_REFUNDED"}"})`);
      fields.push(`salePayment_insert(data: {businessId: $businessId, saleOrderId: $saleId, recordedByUserId: $actor, amount: $negativeAmount, paymentMethod: "MOCK_SANDBOX"})`);
      for (let n = 0; n < validated.length; n++) {
        const item = validated[n];
        add(`item${n}`, "UUID!", item.id); add(`returned${n}`, "Int!", item.quantityReturned); add(`next${n}`, "Int!", item.quantityReturned + item.returnQuantity);
        fields.push(`item${n}: saleItem_updateMany(where: {id: {eq: $item${n}}, quantityReturned: {eq: $returned${n}}}, data: {quantityReturned: $next${n}}) @check(expr: "this == 1", message: "Return quantity changed.")`);
      }
      // Combine variant/sale lines by product before restoring shared inventory.
      const quantities = new Map();
      for (const item of validated) quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.returnQuantity);
      let n = 0;
      for (const [productId, quantity] of quantities) {
        const inv = data.inventoryItems.find(i => i.productId === productId && i.branchId === sale.branchId);
        if (!inv) fail("Inventory record missing; reconcile before approving.");
        add(`inv${n}`, "UUID!", inv.id); add(`before${n}`, "Int!", inv.quantityOnHand); add(`after${n}`, "Int!", inv.quantityOnHand + quantity); add(`product${n}`, "UUID!", productId); add(`qty${n}`, "Int!", quantity);
        fields.push(`stock${n}: inventoryItem_updateMany(where: {id: {eq: $inv${n}}, quantityOnHand: {eq: $before${n}}}, data: {quantityOnHand: $after${n}, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Stock changed. Retry.")`);
        fields.push(`movement${n}: stockMovement_insert(data: {businessId: $businessId, branchId: $branch, productId: $product${n}, userId: $actor, movementType: "SALE_RETURN", quantityChange: $qty${n}, quantityBefore: $before${n}, quantityAfter: $after${n}, referenceId: $id, reason: $reason})`);
        n++;
      }
      add("branch", "UUID!", sale.branchId);
    }
  }
  fields.push(`platformAuditLog_insert(data: {actorUserId: $actor, action: "ONLINE_RETURN_${body.action.toUpperCase()}", targetType: "SALE_RETURN", targetId: $id, summary: $reason})`);
  await query(`mutation OnlineReturnWorkflow(${defs.join(",")}) @transaction { ${fields.join("\n")} }`, variables);
  return readOnlineReturns(session);
}
