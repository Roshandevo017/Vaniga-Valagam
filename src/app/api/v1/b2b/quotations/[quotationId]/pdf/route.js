import { NextResponse } from "next/server";
import { apiError, getServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";
import { buildQuotationPdf } from "@/lib/b2b/quotationPdf";
import { getB2bPermissions } from "@/lib/b2b/service";

export async function GET(_request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const perms = getB2bPermissions(session);
  if (!perms.canView) return apiError("FORBIDDEN", "Not authorized to view B2B quotations.", 403);
  const { quotationId } = await params;
  if (!isValidUuid(quotationId)) return apiError("VALIDATION_ERROR", "Invalid quotationId.", 422);

  try {
    const data = await executeAdminGraphql(
      `query GetQtPdf($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId reason result metadataJson } }`,
      { id: quotationId }
    );
    const row = data?.platformAuditLog;
    if (!row || row.targetType !== "B2B_QUOTATION" || row.targetId !== session.business.id) {
      return apiError("NOT_FOUND", "Quotation not found.", 404);
    }
    let meta = {};
    try { meta = JSON.parse(row.metadataJson || "{}"); } catch { meta = {}; }
    const pdf = buildQuotationPdf({ businessName: session.business.name, quotation: { ...meta, code: row.reason, status: row.result } });
    return new NextResponse(pdf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="quotation_${row.reason || "doc"}.pdf"`,
      },
    });
  } catch (err) {
    console.error("GET quotation PDF failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate quotation PDF.", 500);
  }
}
