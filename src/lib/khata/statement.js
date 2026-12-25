import { spreadsheetText } from "@/lib/reports/validation";
import { buildPdfBufferFromPageStreams, escapePdfText } from "@/lib/admin/pdf";

function csvCell(val) {
  const s = spreadsheetText(val).replace(/"/g, '""');
  return `"${s}"`;
}

/**
 * Generates an Excel-compatible UTF-8 CSV statement for a customer's Khata ledger.
 */
export function buildKhataCsvStatement({ businessName, customer, snapshot, entries = [] }) {
  const header = [
    ["Khata Account Statement", businessName || "Vaniga Valagam"],
    ["Customer", customer?.fullName || ""],
    ["Phone", customer?.phone || ""],
    ["Credit Limit (INR)", Number(snapshot?.creditLimit || 0).toFixed(2)],
    ["Outstanding Balance (INR)", Number(snapshot?.outstandingBalance || 0).toFixed(2)],
    ["Advance Balance (INR)", Number(snapshot?.advanceBalance || 0).toFixed(2)],
    ["Available Credit (INR)", Number(snapshot?.availableCredit || 0).toFixed(2)],
    [],
    ["Date", "Receipt / Ref", "Type", "Direction", "Amount (INR)", "Balance After (INR)", "Payment Mode", "Due Date", "Note"],
  ];

  const rows = entries.map((e) => [
    new Date(e.createdAt).toLocaleString("en-IN"),
    e.receiptNumber || e.saleNumber || "-",
    e.entryType,
    e.direction,
    Number(e.amount || 0).toFixed(2),
    Number(e.balanceAfter || 0).toFixed(2),
    e.paymentMethod || "-",
    e.dueDate ? new Date(e.dueDate).toLocaleDateString("en-IN") : "-",
    e.note || "",
  ]);

  const lines = [...header, ...rows].map((row) => row.map(csvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

/**
 * Generates a printable PDF statement reusing the existing Vaniga Valagam PDF builder.
 */
export function buildKhataPdfStatement({ businessName, customer, snapshot, entries = [] }) {
  const PAGE_HEIGHT = 842;
  const LEFT = 32;
  const lines = [];
  const text = (str, x, top, size = 9, bold = false, rgb = [0.12, 0.14, 0.17]) => {
    const clean = String(str ?? "").replace(/[^\x20-\x7E]/g, " ");
    const color = rgb.map((v) => v.toFixed(2)).join(" ");
    lines.push(
      `BT ${bold ? "/F2" : "/F1"} ${size} Tf ${color} rg ${x} ${(PAGE_HEIGHT - top - size).toFixed(2)} Td (${escapePdfText(clean)}) Tj ET`
    );
  };

  text("DIGITAL KHATA STATEMENT", LEFT, 30, 14, true, [0.14, 0.42, 0.31]);
  text(businessName || "Vaniga Valagam", LEFT, 48, 11, true);
  text(`Customer: ${customer?.fullName || "-"}  |  Phone: ${customer?.phone || "-"}`, LEFT, 68, 9, false);
  text(
    `Credit Limit: INR ${Number(snapshot?.creditLimit || 0).toFixed(2)}   |   Outstanding: INR ${Number(snapshot?.outstandingBalance || 0).toFixed(2)}   |   Available: INR ${Number(snapshot?.availableCredit || 0).toFixed(2)}`,
    LEFT,
    84,
    9,
    true
  );
  text(`Generated: ${new Date().toLocaleString("en-IN")}`, LEFT, 100, 8, false, [0.4, 0.4, 0.45]);

  const pages = [];
  let current = [...lines];
  let y = 128;

  const drawTableHeader = () => {
    text("Date", LEFT, y, 8, true);
    text("Receipt", LEFT + 86, y, 8, true);
    text("Type", LEFT + 166, y, 8, true);
    text("Dr/Cr", LEFT + 266, y, 8, true);
    text("Amount", LEFT + 310, y, 8, true);
    text("Balance", LEFT + 378, y, 8, true);
    text("Note", LEFT + 444, y, 8, true);
    y += 16;
    current.push(`q 0.82 0.84 0.87 RG 0.5 w ${LEFT} ${PAGE_HEIGHT - y + 4} m 563 ${PAGE_HEIGHT - y + 4} l S Q`);
  };

  drawTableHeader();

  for (const e of entries) {
    if (y > 790) {
      pages.push(current.join("\n"));
      current = [];
      y = 40;
      drawTableHeader();
    }
    text(new Date(e.createdAt).toLocaleDateString("en-IN"), LEFT, y, 7.5);
    text((e.receiptNumber || e.saleNumber || "-").slice(0, 14), LEFT + 86, y, 7.5);
    text(String(e.entryType || "").slice(0, 18), LEFT + 166, y, 7.5);
    text(e.direction === "DEBIT" ? "DR" : "CR", LEFT + 266, y, 7.5, true);
    text(Number(e.amount || 0).toFixed(2), LEFT + 310, y, 7.5);
    text(Number(e.balanceAfter || 0).toFixed(2), LEFT + 378, y, 7.5);
    text(String(e.note || "").slice(0, 22), LEFT + 444, y, 7.5);
    y += 14;
  }

  pages.push(current.join("\n"));
  return buildPdfBufferFromPageStreams(pages);
}
