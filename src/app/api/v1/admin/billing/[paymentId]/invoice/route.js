import { NextResponse } from "next/server";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { assertSuperAdminSession } from "@/lib/admin/service";
import { buildInvoicePdfBuffer, getOrCreateBillingInvoice } from "@/lib/admin/billing";

export async function GET(request, context) {
  const session = await getServerSession();
  const guard = assertSuperAdminSession(session);
  if (!guard.ok) return apiError(guard.code, guard.message, guard.status);

  try {
    const { paymentId } = await context.params;
    const result = await getOrCreateBillingInvoice(session, paymentId);
    if (!result.ok) return apiError(result.code, result.message, result.status);

    const { searchParams } = new URL(request.url);
    const format = String(searchParams.get("format") || "json").toLowerCase();

    if (format === "pdf") {
      const pdfBuffer = buildInvoicePdfBuffer(result.document);
      const filename = result.document.invoiceNumber
        ? `${result.document.invoiceNumber}.pdf`
        : `payment-receipt-${paymentId.slice(0, 8)}.pdf`;

      return new NextResponse(pdfBuffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return apiSuccess(result.document);
  } catch (err) {
    console.error("GET /api/v1/admin/billing/[paymentId]/invoice failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate invoice document.", 500);
  }
}
