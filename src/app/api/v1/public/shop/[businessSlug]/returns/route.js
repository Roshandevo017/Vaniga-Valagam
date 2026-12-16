import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerServerSession } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { resolveStoreCustomer } from "@/lib/shop/customer-identity";
import { normalizeOperationalSettings } from "@/lib/shop/operational-settings";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

export async function GET(_req, { params }) {
  try {
    const { businessSlug } = await params;
    const shopRes = await getPublicShopBySlug(businessSlug);
    if (!shopRes.ok) {
      return NextResponse.json({ error: "Storefront not found." }, { status: 404 });
    }
    const session = await getCustomerServerSession();
    const customer = await resolveStoreCustomer(session, shopRes.data.shop.businessId);
    if (!customer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const businessId = shopRes.data.shop.businessId;
    const data = await query(
      `query CustomerReturnsAndOrders($businessId: UUID!, $customerId: UUID!) {
        saleOrders(
          where: {
            businessId: { eq: $businessId },
            customerId: { eq: $customerId },
            transactionType: { eq: "ONLINE_SHOP" }
          },
          orderBy: [{ soldAt: DESC }],
          limit: 50
        ) {
          id invoiceNumber fulfillmentStatus status totalAmount paidAmount refundedAmount soldAt
        }
        saleReturns(
          where: {
            businessId: { eq: $businessId },
            saleOrder: { customerId: { eq: $customerId } }
          },
          orderBy: [{ returnedAt: DESC }],
          limit: 50
        ) {
          id saleOrderId refundAmount refundStatus reason itemsJson returnedAt
          saleOrder { customerId invoiceNumber }
        }
        onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
          deliveryConfigJson
        }
      }`,
      { businessId, customerId: customer.id }
    );

    let deliveryConfig = {};
    try {
      deliveryConfig = JSON.parse(data.onlineShops?.[0]?.deliveryConfigJson || "{}");
    } catch {
      deliveryConfig = {};
    }
    const settings = normalizeOperationalSettings(deliveryConfig?.operations);
    const windowMs = (settings.returnWindowDays || 7) * 86400000;

    const orders = data.saleOrders || [];
    const eligibleOrders = orders.filter(
      (o) =>
        o.fulfillmentStatus === "DELIVERED" &&
        Date.now() - Date.parse(o.soldAt) <= windowMs
    );

    const itemsByOrder = {};
    if (eligibleOrders.length > 0) {
      const orderIds = eligibleOrders.map((o) => o.id);
      const itemsRes = await query(
        `query CustomerOrderItems($businessId: UUID!, $orderIds: [UUID!]!) {
          saleItems(where: { businessId: { eq: $businessId }, saleOrderId: { in: $orderIds } }, limit: 500) {
            id saleOrderId productId quantity quantityReturned lineTotal
            product { name }
          }
        }`,
        { businessId, orderIds }
      );
      for (const item of itemsRes.saleItems || []) {
        (itemsByOrder[item.saleOrderId] ||= []).push(item);
      }
    }

    const returns = (data.saleReturns || []).filter(
      (r) => r.saleOrder?.customerId === customer.id
    );

    return NextResponse.json({
      ok: true,
      returnWindowDays: settings.returnWindowDays || 7,
      eligibleOrders: eligibleOrders.map((o) => ({
        ...o,
        items: itemsByOrder[o.id] || [],
      })),
      returns,
    });
  } catch (err) {
    console.error("GET public returns error:", err);
    return NextResponse.json({ error: "Unable to load returns." }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  try {
    const { businessSlug } = await params;
    const shopRes = await getPublicShopBySlug(businessSlug);
    if (!shopRes.ok) {
      return NextResponse.json({ error: "Storefront not found." }, { status: 404 });
    }
    const session = await getCustomerServerSession();
    const customer = await resolveStoreCustomer(session, shopRes.data.shop.businessId);
    if (!customer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const saleId = String(body.saleId || "").trim();
    const reason = String(body.reason || "").trim();
    const items = Array.isArray(body.items) ? body.items : [];
    const idempotencyKey = String(body.idempotencyKey || "").trim();

    if (!saleId || !reason || reason.length > 255) {
      return NextResponse.json(
        { error: "Order and return reason (1–255 chars) are required." },
        { status: 400 }
      );
    }
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(idempotencyKey)) {
      return NextResponse.json(
        { error: "A valid idempotency key is required." },
        { status: 400 }
      );
    }

    const businessId = shopRes.data.shop.businessId;
    const data = await query(
      `query CustomerReturnContext($businessId: UUID!, $saleId: UUID!, $customerId: UUID!) {
        saleOrders(
          where: {
            id: { eq: $saleId },
            businessId: { eq: $businessId },
            customerId: { eq: $customerId }
          },
          limit: 1
        ) {
          id transactionType fulfillmentStatus paidAmount refundedAmount updatedAt soldAt
        }
        saleItems(where: { businessId: { eq: $businessId }, saleOrderId: { eq: $saleId } }) {
          id productId quantity quantityReturned lineTotal
        }
        saleReturns(where: { businessId: { eq: $businessId }, saleOrderId: { eq: $saleId } }) {
          id idempotencyKey refundStatus
        }
        onlineShops(where: { businessId: { eq: $businessId } }, limit: 1) {
          deliveryConfigJson
        }
      }`,
      { businessId, saleId, customerId: customer.id }
    );

    const sale = data.saleOrders?.[0];
    if (!sale || sale.transactionType !== "ONLINE_SHOP") {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (sale.fulfillmentStatus !== "DELIVERED") {
      return NextResponse.json(
        { error: "Only delivered orders are eligible for return." },
        { status: 422 }
      );
    }

    const dup = (data.saleReturns || []).find(
      (r) => r.idempotencyKey === idempotencyKey
    );
    if (dup) {
      return NextResponse.json({ ok: true, returnRequest: dup, deduplicated: true });
    }

    let deliveryConfig = {};
    try {
      deliveryConfig = JSON.parse(data.onlineShops?.[0]?.deliveryConfigJson || "{}");
    } catch {
      deliveryConfig = {};
    }
    const settings = normalizeOperationalSettings(deliveryConfig?.operations);
    if (Date.now() - Date.parse(sale.soldAt) > (settings.returnWindowDays || 7) * 86400000) {
      return NextResponse.json(
        { error: "Return window has expired for this order." },
        { status: 422 }
      );
    }

    if (!items.length || new Set(items.map((i) => i.id)).size !== items.length) {
      return NextResponse.json(
        { error: "Select distinct items to return." },
        { status: 422 }
      );
    }

    let amount = 0;
    for (const input of items) {
      const item = (data.saleItems || []).find((i) => i.id === input.id);
      if (
        !item ||
        !Number.isInteger(input.quantity) ||
        input.quantity <= 0 ||
        input.quantity > item.quantity - item.quantityReturned
      ) {
        return NextResponse.json(
          { error: "Invalid or already returned item quantity." },
          { status: 422 }
        );
      }
      amount += (item.lineTotal * input.quantity) / item.quantity;
    }
    amount = Math.round(amount * 100) / 100;
    const remaining = Math.round((sale.paidAmount - sale.refundedAmount) * 100) / 100;
    if (amount > remaining) {
      return NextResponse.json(
        { error: "Refund amount exceeds remaining paid amount." },
        { status: 422 }
      );
    }

    const id = crypto.randomUUID();
    await query(
      `mutation CreateCustomerReturn(
        $id: UUID!,
        $businessId: UUID!,
        $saleId: UUID!,
        $actor: UUID!,
        $key: String!,
        $amount: Float!,
        $reason: String!,
        $items: String!,
        $previous: Timestamp!
      ) @transaction {
        saleOrder_updateMany(
          where: { id: { eq: $saleId }, businessId: { eq: $businessId }, updatedAt: { eq: $previous } },
          data: { updatedAt_expr: "request.time" }
        ) @check(expr: "this == 1", message: "Order changed. Please retry.")
        saleReturn_insert(data: {
          id: $id,
          businessId: $businessId,
          saleOrderId: $saleId,
          processedByUserId: $actor,
          idempotencyKey: $key,
          refundAmount: $amount,
          refundMethod: "MOCK_SANDBOX",
          refundStatus: "REQUESTED",
          reason: $reason,
          itemsJson: $items
        })
      }`,
      {
        id,
        businessId,
        saleId: sale.id,
        actor: session.user.id,
        key: idempotencyKey,
        amount,
        reason,
        items: JSON.stringify(items),
        previous: sale.updatedAt,
      }
    );

    return NextResponse.json(
      { ok: true, returnRequest: { id, refundAmount: amount, refundStatus: "REQUESTED" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST public returns error:", err);
    return NextResponse.json({ error: "Unable to submit return request." }, { status: 500 });
  }
}
