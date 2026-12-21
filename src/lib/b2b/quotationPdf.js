import { buildPdfBufferFromPageStreams, escapePdfText } from "@/lib/admin/pdf";

export function buildQuotationPdf({ businessName, quotation }) {
  const H = 842;
  const L = 36;
  const lines = [];
  const text = (str, x, top, size = 9, bold = false, rgb = [0.12, 0.14, 0.17]) => {
    const clean = String(str ?? "").replace(/[^\x20-\x7E]/g, " ");
    const c = rgb.map((v) => v.toFixed(2)).join(" ");
    lines.push(`BT ${bold ? "/F2" : "/F1"} ${size} Tf ${c} rg ${x} ${(H - top - size).toFixed(2)} Td (${escapePdfText(clean)}) Tj ET`);
  };

  text("WHOLESALE QUOTATION", L, 34, 15, true, [0.14, 0.42, 0.31]);
  text(businessName || "Vaniga Valagam", L, 54, 11, true);
  text(`Quotation #: ${quotation.code || "-"}  |  Status: ${quotation.status || "-"}`, L, 76, 9);
  text(`Dealer: ${quotation.companyName || "-"}  |  GSTIN: ${quotation.gstin || "N/A"}`, L, 92, 9);
  text(`Pickup Branch: ${quotation.branchName || "-"}  (In-Store Pickup Only)`, L, 108, 9);

  let y = 138;
  text("Product", L, y, 8.5, true);
  text("Qty", 300, y, 8.5, true);
  text("Unit Price", 360, y, 8.5, true);
  text("Total", 460, y, 8.5, true);
  y += 18;
  for (const item of quotation.items || []) {
    text(String(item.productName || "").slice(0, 42), L, y, 8.5);
    text(String(item.quantity || 0), 300, y, 8.5);
    text(`INR ${Number(item.unitPrice || 0).toFixed(2)}`, 360, y, 8.5);
    text(`INR ${Number(item.lineTotal || 0).toFixed(2)}`, 460, y, 8.5);
    y += 16;
  }
  y += 10;
  text(`GRAND TOTAL: INR ${Number(quotation.grandTotal || 0).toFixed(2)}`, 340, y, 10, true);
  text(`Valid Until: ${quotation.validUntil ? new Date(quotation.validUntil).toLocaleDateString("en-IN") : "-"}`, L, y + 24, 8, false, [0.4, 0.4, 0.45]);

  return buildPdfBufferFromPageStreams([lines.join("\n")]);
}
