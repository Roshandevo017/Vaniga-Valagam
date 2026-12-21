import crypto from "node:crypto";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

export async function commitOnlineCheckout({ shop, branchId, customerId, customerName, customerPhone, customerEmail, deliveryAddress, normalizedItems, subtotal, taxTotal, grandTotal, idempotencyKey, invoiceNumber, isMockPaid }) {
  const businessId = shop.businessId;
  const snapshot = await query(`query CheckoutInventorySnapshot($businessId: UUID!, $branchId: UUID!) { inventoryItems(where: {businessId: {eq: $businessId}, branchId: {eq: $branchId}}) { id productId quantityOnHand reservedQuantity } }`, { businessId, branchId });
  const id = crypto.randomUUID();
  const variables = { id, businessId, branchId, customerId, name: customerName.slice(0,120), phone: customerPhone.slice(0,30), email: customerEmail, address: JSON.stringify(deliveryAddress), state: String(deliveryAddress.state || "").slice(0,100), key: idempotencyKey, number: invoiceNumber, subtotal, tax: taxTotal, total: grandTotal, paid: isMockPaid ? grandTotal : 0 };
  const types = { id: "UUID!", businessId: "UUID!", branchId: "UUID!", customerId: "UUID!", name: "String!", phone: "String!", email: "String", address: "String!", state: "String!", key: "String!", number: "String!", subtotal: "Float!", tax: "Float!", total: "Float!", paid: "Float!" };
  const fields = [`saleOrder_insert(data: {id: $id, businessId: $businessId, branchId: $branchId, customerId: $customerId, customerName: $name, customerPhone: $phone, customerEmail: $email, shippingAddressJson: $address, deliveryState: $state, idempotencyKey: $key, saleNumber: $number, invoiceNumber: $number, transactionType: "ONLINE_SHOP", fulfillmentStatus: "PENDING", status: "COMPLETED", paymentStatus: "${isMockPaid ? "PAID" : "PENDING"}", subtotalAmount: $subtotal, taxableAmount: $subtotal, taxAmount: $tax, totalAmount: $total, paidAmount: $paid})`];
  const add = (key, type, value) => { variables[key] = value; types[key] = type; };
  const quantities = new Map();
  for (let n = 0; n < normalizedItems.length; n++) {
    const item = normalizedItems[n];
    add(`item${n}`, "UUID!", crypto.randomUUID()); add(`product${n}`, "UUID!", item.product.id); add(`qty${n}`, "Int!", item.quantity); add(`price${n}`, "Float!", Number(item.product.sellingPrice)); add(`taxable${n}`, "Float!", item.taxableValue); add(`tax${n}`, "Float!", item.taxAmount); add(`line${n}`, "Float!", item.lineTotal);
    fields.push(`item${n}: saleItem_insert(data: {id: $item${n}, businessId: $businessId, saleOrderId: $id, productId: $product${n}, quantity: $qty${n}, unitPrice: $price${n}, taxableValue: $taxable${n}, taxAmount: $tax${n}, lineTotal: $line${n}})`);
    fields.push(`reservation${n}: inventoryReservation_insert(data: {businessId: $businessId, branchId: $branchId, productId: $product${n}, saleOrderId: $id, saleItemId: $item${n}, quantity: $qty${n}, status: "ACTIVE"})`);
    const group = quantities.get(item.product.id) || { quantity: 0, backorder: item.product.availabilityMode === "ALLOW_BACKORDER" };
    group.quantity += item.quantity; quantities.set(item.product.id, group);
  }
  let n = 0;
  for (const [productId, group] of quantities) {
    const inv = snapshot.inventoryItems?.find(i => i.productId === productId);
    if (!inv || (!group.backorder && inv.quantityOnHand - inv.reservedQuantity < group.quantity)) return { ok: false, status: 409, error: "Stock changed. Refresh your cart." };
    add(`inv${n}`, "UUID!", inv.id); add(`before${n}`, "Int!", inv.reservedQuantity); add(`after${n}`, "Int!", inv.reservedQuantity + group.quantity); add(`stock${n}`, "Int!", inv.quantityOnHand); add(`stockProduct${n}`, "UUID!", productId);
    fields.push(`inventory${n}: inventoryItem_updateMany(where: {id: {eq: $inv${n}}, reservedQuantity: {eq: $before${n}}, quantityOnHand: {eq: $stock${n}}}, data: {reservedQuantity: $after${n}, updatedAt_expr: "request.time"}) @check(expr: "this == 1", message: "Stock changed. Retry checkout.")`);
    fields.push(`movement${n}: stockMovement_insert(data: {businessId: $businessId, branchId: $branchId, productId: $stockProduct${n}, movementType: "ONLINE_RESERVE", quantityChange: 0, quantityBefore: $stock${n}, quantityAfter: $stock${n}, referenceId: $id, reason: "Online checkout reservation"})`);
    n++;
  }
  if (isMockPaid) fields.push(`salePayment_insert(data: {businessId: $businessId, saleOrderId: $id, amount: $paid, paymentMethod: "MOCK_SANDBOX", referenceNumber: $number})`);
  fields.push(`platformAuditLog_insert(data: {action: "ONLINE_ORDER_CREATED", targetType: "SALE_ORDER", targetId: $id, summary: $number})`);
  try {
    await query(`mutation CommitOnlineCheckout(${Object.entries(types).map(([key,type]) => `$${key}: ${type}`).join(",")}) @transaction { ${fields.join("\n")} }`, variables);
    if (customerPhone) {
      import("@/lib/messaging/engine")
        .then(async ({ dispatchNotificationEvent }) => {
          await dispatchNotificationEvent({
            businessId,
            branchId,
            businessName: shop.shopName || null,
            eventKey: "ORDER_CONFIRMATION",
            recipientPhone: customerPhone,
            recipientName: customerName,
            customerId,
            variables: {
              orderNumber: invoiceNumber,
              amount: `₹${Number(grandTotal).toFixed(2)}`,
            },
            referenceType: "SALE_ORDER",
            referenceId: id,
            idempotencyKey: `online-order:${id}`,
          });
          await dispatchNotificationEvent({
            businessId,
            branchId,
            businessName: shop.shopName || null,
            eventKey: "RESERVATION_CONFIRMATION",
            recipientPhone: customerPhone,
            recipientName: customerName,
            customerId,
            variables: {
              orderNumber: invoiceNumber,
              itemSummary: `${normalizedItems.length} item(s)`,
              expiresAt: "Per store policy",
            },
            referenceType: "INVENTORY_RESERVATION",
            referenceId: id,
            idempotencyKey: `online-resv:${id}`,
          });
          if (isMockPaid) {
            await dispatchNotificationEvent({
              businessId,
              branchId,
              businessName: shop.shopName || null,
              eventKey: "PAYMENT_CONFIRMATION",
              recipientPhone: customerPhone,
              recipientName: customerName,
              customerId,
              variables: {
                orderNumber: invoiceNumber,
                amount: `₹${Number(grandTotal).toFixed(2)}`,
                paymentMethod: "ONLINE_PAYMENT",
              },
              referenceType: "SALE_PAYMENT",
              referenceId: id,
              idempotencyKey: `online-pay:${id}`,
            });
          }
        })
        .catch(() => null);
    }
    return { ok: true, status: 201, data: { orderId: id, orderNumber: invoiceNumber, grandTotal, paymentStatus: isMockPaid ? "PAID" : "PENDING", fulfillmentStatus: "PENDING" } };
  } catch { return { ok: false, status: 409, error: "Checkout could not commit. Refresh and retry with the same checkout key." }; }
}
