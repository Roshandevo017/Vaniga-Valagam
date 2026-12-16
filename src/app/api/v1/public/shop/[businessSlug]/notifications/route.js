import { NextResponse } from "next/server";
import { getCustomerServerSession } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { resolveStoreCustomer } from "@/lib/shop/customer-identity";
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
      `query CustomerNotifications($businessId: UUID!, $userId: UUID!) {
        notifications(
          where: { businessId: { eq: $businessId }, userId: { eq: $userId } },
          orderBy: [{ createdAt: DESC }],
          limit: 50
        ) {
          id title message category isRead createdAt
        }
      }`,
      { businessId, userId: session.user.id }
    );

    return NextResponse.json({
      ok: true,
      notifications: data.notifications || [],
    });
  } catch (err) {
    console.error("GET customer notifications error:", err);
    return NextResponse.json({ ok: true, notifications: [] });
  }
}

export async function PATCH(req, { params }) {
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
    const id = String(body.id || "").trim();
    const businessId = shopRes.data.shop.businessId;

    if (id) {
      await query(
        `mutation MarkCustomerNotificationRead($id: UUID!, $businessId: UUID!, $userId: UUID!) {
          notification_updateMany(
            where: { id: { eq: $id }, businessId: { eq: $businessId }, userId: { eq: $userId } },
            data: { isRead: true }
          )
        }`,
        { id, businessId, userId: session.user.id }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH customer notifications error:", err);
    return NextResponse.json({ error: "Unable to update notification." }, { status: 500 });
  }
}
