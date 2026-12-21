import { NextResponse } from "next/server";
import { apiError, apiSuccess, getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { getCustomerCreditSnapshot, getCustomerKhataEntries } from "@/lib/khata/service";
import { buildKhataCsvStatement, buildKhataPdfStatement } from "@/lib/khata/statement";

export async function GET(request, { params }) {
  const session = await getCustomerServerSession();
  if (!session?.authenticated) {
    return apiError("UNAUTHORIZED", "Please sign in to view your credit account.", 401);
  }

  const { businessSlug } = await params;
  const { searchParams } = new URL(request.url);
  const format = String(searchParams.get("format") || "json").toLowerCase();

  try {
    const shopData = await executeAdminGraphql(
      `query GetShopForCustKhata($slug: String!) {
        onlineShops(where: { slug: { eq: $slug } }, limit: 1) {
          businessId shopName
        }
      }`,
      { slug: String(businessSlug || "").toLowerCase() }
    );
    const shop = shopData?.onlineShops?.[0];
    if (!shop?.businessId) {
      return apiError("NOT_FOUND", "Store not found.", 404);
    }

    const custData = await executeAdminGraphql(
      `query FindCustomerByAuth($businessId: UUID!, $authUserId: UUID!) {
        customers(
          where: {
            _and: [
              { businessId: { eq: $businessId } },
              { authUserId: { eq: $authUserId } }
            ]
          }
          limit: 1
        ) {
          id fullName phone email
        }
      }`,
      { businessId: shop.businessId, authUserId: session.user.id }
    );
    const customer = custData?.customers?.[0];
    if (!customer) {
      return apiSuccess({ hasAccount: false, account: null, entries: [] });
    }

    const [snapshot, entries] = await Promise.all([
      getCustomerCreditSnapshot(shop.businessId, customer.id),
      getCustomerKhataEntries(shop.businessId, customer.id),
    ]);

    if (format === "pdf") {
      const pdf = buildKhataPdfStatement({
        businessName: shop.shopName,
        customer,
        snapshot,
        entries,
      });
      return new NextResponse(pdf, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="my_khata_statement.pdf"`,
        },
      });
    }

    if (format === "csv") {
      const csv = buildKhataCsvStatement({
        businessName: shop.shopName,
        customer,
        snapshot,
        entries,
      });
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="my_khata_statement.csv"`,
        },
      });
    }

    return apiSuccess({
      hasAccount: snapshot.hasAccount,
      customer: { fullName: customer.fullName, phone: customer.phone },
      account: snapshot,
      entries: [...entries].reverse(),
    });
  } catch (err) {
    console.error("GET public shop khata failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load your credit statement.", 500);
  }
}
