import { NextResponse } from "next/server";
import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { buildInvoicePdfBuffer, getOrCreateBillingInvoice } from "@/lib/admin/billing";
import { getSubscriptionPermissions } from "@/lib/subscription/service";

export async function GET(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getSubscriptionPermissions(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view subscription invoices.", 403);
  }

  try {
    const { paymentId } = await context.params;
    const result = await getOrCreateBillingInvoice(session, paymentId, {
      scopedBusinessId: session.business.id,
    });
    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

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
    console.error("GET /api/v1/subscription/invoices/[paymentId] failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to load subscription invoice.", 500);
  }
}
