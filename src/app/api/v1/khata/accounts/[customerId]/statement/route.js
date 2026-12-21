import { NextResponse } from "next/server";
import { apiError, getServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";
import {
  getCustomerCreditSnapshot,
  getCustomerKhataEntries,
  getKhataPermissionsForSession,
} from "@/lib/khata/service";
import { buildKhataCsvStatement, buildKhataPdfStatement } from "@/lib/khata/statement";

export async function GET(request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getKhataPermissionsForSession(session);
  if (!perms.canView) return apiError("FORBIDDEN", "Not authorized to export statements.", 403);

  const { customerId } = await params;
  if (!isValidUuid(customerId)) return apiError("VALIDATION_ERROR", "Invalid customerId.", 422);

  const { searchParams } = new URL(request.url);
  const format = String(searchParams.get("format") || "pdf").toLowerCase();

  try {
    const custData = await executeAdminGraphql(
      `query GetCustForStmt($id: UUID!) { customer(id: $id) { id businessId fullName phone } }`,
      { id: customerId }
    );
    const customer = custData?.customer;
    if (!customer || customer.businessId !== session.business.id) {
      return apiError("NOT_FOUND", "Customer not found.", 404);
    }

    const [snapshot, entries] = await Promise.all([
      getCustomerCreditSnapshot(session.business.id, customerId),
      getCustomerKhataEntries(session.business.id, customerId),
    ]);

    const safeName = String(customer.fullName || "customer").replace(/[^a-zA-Z0-9_-]+/g, "_");
    if (format === "csv" || format === "excel") {
      const csv = buildKhataCsvStatement({
        businessName: session.business.name,
        customer,
        snapshot,
        entries,
      });
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="khata_${safeName}.csv"`,
        },
      });
    }

    const pdf = buildKhataPdfStatement({
      businessName: session.business.name,
      customer,
      snapshot,
      entries,
    });
    return new NextResponse(pdf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="khata_${safeName}.pdf"`,
      },
    });
  } catch (err) {
    console.error("GET khata statement failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate Khata statement.", 500);
  }
}
