import { NextResponse } from "next/server";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import { buildPosInvoicePdfBuffer } from "@/lib/pos/invoicePdf";
import {
  canAccessSaleForSession,
  getPosInvoiceBusinessProfile,
  getPosPermissionsForSession,
  getSaleOrderDetail,
} from "@/lib/pos/service";

export async function GET(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) {
    return apiError("FORBIDDEN", "You do not have permission to view POS invoices.", 403);
  }

  const { saleId } = await context.params;
  if (!isValidUuid(saleId)) {
    return apiError("VALIDATION_ERROR", "Invalid sale ID format.", 422);
  }

  try {
    const detail = await getSaleOrderDetail(saleId);
    if (!detail) {
      return apiError("NOT_FOUND", "Sale not found.", 404);
    }
    if (!canAccessSaleForSession(session, detail.sale)) {
      return apiError("FORBIDDEN", "You do not have access to this sale.", 403);
    }

    const { searchParams } = new URL(request.url);
    const format = String(searchParams.get("format") || "json").toLowerCase();
    if (format !== "pdf") {
      return apiSuccess(detail);
    }

    const business = await getPosInvoiceBusinessProfile(session.business.id);
    if (!business) {
      return apiError("NOT_FOUND", "Business profile not found.", 404);
    }

    const s = detail.sale;
    const pdfBuffer = buildPosInvoicePdfBuffer(detail, business);
    const filename = `${s.invoiceNumber || s.saleNumber || saleId.slice(0, 8)}.pdf`;
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/v1/sales/[saleId]/invoice failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate POS invoice.", 500);
  }
}
