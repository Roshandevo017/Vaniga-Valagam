import { NextResponse } from "next/server";
import { apiError, getServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { isValidUuid } from "@/lib/branch/service";
import { getHrPermissions } from "@/lib/hr/service";
import { buildPayslipPdf } from "@/lib/hr/payslip";

export async function GET(_request, { params }) {
  const session = await getServerSession();
  if (!session.authenticated) return apiError("UNAUTHORIZED", "Authentication required.", 401);
  if (!session.business?.id) return apiError("FORBIDDEN", "Active business context required.", 403);
  const { payrollId } = await params;
  if (!isValidUuid(payrollId)) return apiError("VALIDATION_ERROR", "Invalid payrollId.", 422);

  try {
    const data = await executeAdminGraphql(
      `query GetPayrollRec($id: UUID!) { platformAuditLog(id: $id) { id targetType targetId metadataJson } }`,
      { id: payrollId }
    );
    const row = data?.platformAuditLog;
    if (!row || row.targetType !== "HR_PAYROLL" || row.targetId !== session.business.id) {
      return apiError("NOT_FOUND", "Payslip not found.", 404);
    }
    let payroll = {};
    try { payroll = JSON.parse(row.metadataJson || "{}"); } catch { payroll = {}; }
    const perms = getHrPermissions(session);
    if (!perms.canViewSalaries && payroll.userId !== session.user.id) {
      return apiError("FORBIDDEN", "Not authorized to download this payslip.", 403);
    }
    const pdf = buildPayslipPdf({ businessName: session.business.name, payroll });
    return new NextResponse(pdf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="payslip_${payroll.monthKey || "record"}.pdf"`,
      },
    });
  } catch (err) {
    console.error("GET payslip PDF failed:", err);
    return apiError("INTERNAL_ERROR", "Unable to generate payslip PDF.", 500);
  }
}
