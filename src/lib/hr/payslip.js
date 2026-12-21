import { buildPdfBufferFromPageStreams, escapePdfText } from "@/lib/admin/pdf";

export function buildPayslipPdf({ businessName, payroll }) {
  const H = 842;
  const L = 40;
  const lines = [];
  const text = (str, x, top, size = 10, bold = false, rgb = [0.12, 0.14, 0.17]) => {
    const clean = String(str ?? "").replace(/[^\x20-\x7E]/g, " ");
    const c = rgb.map((v) => v.toFixed(2)).join(" ");
    lines.push(`BT ${bold ? "/F2" : "/F1"} ${size} Tf ${c} rg ${x} ${(H - top - size).toFixed(2)} Td (${escapePdfText(clean)}) Tj ET`);
  };

  text("EMPLOYEE PAYSLIP", L, 36, 16, true, [0.14, 0.42, 0.31]);
  text(businessName || "Vaniga Valagam", L, 58, 12, true);
  text(`Month: ${payroll.monthKey || "-"}`, L, 82, 10);
  text(`Employee: ${payroll.employeeName || "-"}  |  ${payroll.designation || "Staff"} (${payroll.department || "Operations"})`, L, 98, 10, true);

  let y = 136;
  const row = (label, value, bold = false) => {
    text(label, L, y, 10, bold);
    text(`INR ${Number(value || 0).toFixed(2)}`, 400, y, 10, bold);
    y += 20;
  };
  row("Basic Salary", payroll.basicSalary);
  row("Allowances", payroll.allowances);
  row(`Overtime Pay (${payroll.overtimeHours || 0} hrs)`, payroll.overtimePay);
  row(`Sales Commission (on INR ${Number(payroll.monthlySales || 0).toFixed(2)})`, payroll.commission);
  row("Gross Pay", payroll.grossPay, true);
  row("Deductions", payroll.deductions);
  y += 8;
  row("NET PAYABLE SALARY", payroll.netPay, true);

  text(`Generated on: ${new Date(payroll.generatedAt || Date.now()).toLocaleString("en-IN")}`, L, y + 30, 8, false, [0.4, 0.4, 0.45]);
  return buildPdfBufferFromPageStreams([lines.join("\n")]);
}
