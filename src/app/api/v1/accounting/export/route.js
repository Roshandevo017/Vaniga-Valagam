import { NextResponse } from "next/server";
import { apiError, getServerSession } from "@/lib/auth/session";
import {
  buildFinancialDashboard,
  buildTallyPrimeXml,
  buildZohoBooksCsv,
  getAccountingPermissions,
  listManualJournals,
} from "@/lib/accounting/service";

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getAccountingPermissions(session);
  if (!perms.canExportErp) return apiError("FORBIDDEN", "Not authorized to export accounting data.", 403);

  const { searchParams } = new URL(request.url);
  const format = String(searchParams.get("format") || "zoho_csv").toLowerCase();
  if (!["zoho_csv", "tally_xml", "tally", "json"].includes(format)) {
    return apiError("VALIDATION_ERROR", `Unsupported export format: ${format}`, 422);
  }

  try {
    const journals = await listManualJournals(session.business.id);
    if (format === "tally_xml" || format === "tally") {
      const xml = buildTallyPrimeXml({ businessName: session.business.name, journals });
      return new NextResponse(xml, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="tally_prime_vouchers.xml"`,
        },
      });
    }
    if (format === "json") {
      const dash = await buildFinancialDashboard(session.business.id);
      return new NextResponse(JSON.stringify(dash, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="accounting_export.json"`,
        },
      });
    }
    const csv = buildZohoBooksCsv({ journals });
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="zoho_books_journals.csv"`,
      },
    });
  } catch (err) {
    console.error("GET /api/v1/accounting/export failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to export accounting data.", 500);
  }
}
