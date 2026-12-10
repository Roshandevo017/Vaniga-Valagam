import { buildPdfBufferFromPageStreams, escapePdfText } from "@/lib/admin/pdf";
import {
  amountToIndianWords,
  formatPosInvoiceDate,
  getPosInvoiceData,
} from "@/lib/pos/invoiceData";

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const LEFT = 25;
const RIGHT = 25;
const CONTENT_WIDTH = PAGE_WIDTH - LEFT - RIGHT;
const CONTENT_BOTTOM = PAGE_HEIGHT - 25;
const SUMMARY_RESERVE = 142;
const COLUMN_WIDTHS = [145, 49, 31, 62, 73, 47, 66, 72];
const COLUMN_TITLES = ["Description", "HSN/SAC", "Qty", "Unit price", "Taxable", "Tax rate", "Tax amount", "Total"];

function color(rgb) {
  return rgb.map((value) => Number(value).toFixed(3)).join(" ");
}

function drawText(page, value, x, top, size = 8, bold = false, options = {}) {
  let text = String(value ?? "").replace(/[^\x20-\x7E]/g, " ");
  if (options.width) {
    const maxLength = Math.floor(options.width / (size * 0.52));
    if (text.length > maxLength) {
      text = `${text.slice(0, Math.max(0, maxLength - 3))}...`;
    }
  }
  const approxWidth = text.length * size * 0.5;
  const adjustedX =
    options.align === "right" ? x + Math.max(0, (options.width || 0) - approxWidth) : x;
  const fill = color(options.color || [0.12, 0.14, 0.17]);
  page.push(
    `BT ${bold ? "/F2" : "/F1"} ${size} Tf ${fill} rg ${adjustedX.toFixed(2)} ${(PAGE_HEIGHT - top - size).toFixed(2)} Td (${escapePdfText(text)}) Tj ET`
  );
}

function drawRect(page, x, top, width, height, fill, stroke = null) {
  const bottom = PAGE_HEIGHT - top - height;
  if (fill) {
    page.push(`q ${color(fill)} rg ${x} ${bottom} ${width} ${height} re f Q`);
  }
  if (stroke) {
    page.push(`q ${color(stroke)} RG 0.5 w ${x} ${bottom} ${width} ${height} re S Q`);
  }
}

function drawLine(page, x1, top1, x2, top2, stroke = [0.82, 0.84, 0.87]) {
  page.push(
    `q ${color(stroke)} RG 0.5 w ${x1} ${PAGE_HEIGHT - top1} m ${x2} ${PAGE_HEIGHT - top2} l S Q`
  );
}

function wrapText(value, maxLength) {
  const words = String(value || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (word.length > maxLength) {
      if (line) lines.push(line);
      line = "";
      for (let index = 0; index < word.length; index += maxLength) {
        const part = word.slice(index, index + maxLength);
        if (part.length === maxLength) lines.push(part);
        else line = part;
      }
      continue;
    }
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["-"];
}

function formatPdfMoney(value, currency) {
  const amount = Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency === "INR" ? "INR" : currency} ${amount}`;
}

function drawInvoiceHeader(page, invoice, continued = false) {
  const { seller, sale, buyer, placeOfSupply, supplyType } = invoice;
  drawRect(page, LEFT, 25, 34, 34, [0.49, 0.16, 0.91]);
  drawText(page, (seller.name || "VV").slice(0, 2).toUpperCase(), LEFT + 8, 36, 12, true, {
    color: [1, 1, 1],
  });

  const rightWidth = 162;
  const rightX = PAGE_WIDTH - RIGHT - rightWidth;
  const leftX = LEFT + 43;
  const leftWidth = rightX - leftX - 8;
  drawText(page, seller.name, leftX, 25, 12, true, { width: leftWidth });
  drawText(page, [seller.address, seller.branchName && `Branch: ${seller.branchName}`, seller.branchAddress].filter(Boolean).join("  |  "), leftX, 41, 7.5, false, { width: leftWidth });
  drawText(page, [seller.phone, seller.email].filter(Boolean).join("  |  ") || " ", leftX, 53, 7.5, false, { width: leftWidth });
  drawText(page, `GSTIN: ${seller.gstin}`, leftX, 65, 7.5, true, { width: leftWidth });
  drawText(page, continued ? "TAX INVOICE (CONTINUED)" : "TAX INVOICE", rightX, 25, 9, true, {
    width: rightWidth,
    align: "right",
    color: [0.39, 0.12, 0.76],
  });
  drawText(page, `Invoice: ${sale.invoiceNumber || sale.saleNumber || "-"}`, rightX, 40, 8, true, {
    width: rightWidth,
    align: "right",
  });
  drawText(page, `Date: ${formatPosInvoiceDate(sale.createdAt || sale.soldAt)}`, rightX, 53, 8, false, {
    width: rightWidth,
    align: "right",
  });
  drawText(page, `Sale: ${sale.saleNumber || "-"}`, rightX, 65, 7.5, false, {
    width: rightWidth,
    align: "right",
    color: [0.36, 0.39, 0.43],
  });
  drawLine(page, LEFT, 76, PAGE_WIDTH - RIGHT, 76);

  if (continued) {
    drawText(page, `Bill to: ${buyer.name}  |  Place of supply: ${placeOfSupply} (${supplyType === "INTER_STATE" ? "IGST" : "CGST + SGST"})`, LEFT, 84, 7.5);
    return 102;
  }

  const gap = 9;
  const cardWidth = (CONTENT_WIDTH - gap) / 2;
  const cardTop = 84;
  const cardHeight = 61;
  drawRect(page, LEFT, cardTop, cardWidth, cardHeight, [0.97, 0.98, 0.99], [0.84, 0.86, 0.89]);
  drawRect(page, LEFT + cardWidth + gap, cardTop, cardWidth, cardHeight, [0.97, 0.98, 0.99], [0.84, 0.86, 0.89]);
  drawText(page, "BILL TO", LEFT + 7, cardTop + 6, 7, true, { color: [0.35, 0.38, 0.42] });
  drawText(page, buyer.name, LEFT + 7, cardTop + 17, 8.5, true, { width: cardWidth - 14 });
  drawText(page, buyer.address || "-", LEFT + 7, cardTop + 29, 7.2, false, { width: cardWidth - 14 });
  drawText(page, [buyer.phone, buyer.email, buyer.gstin && `GSTIN: ${buyer.gstin}`].filter(Boolean).join("  |  ") || " ", LEFT + 7, cardTop + 42, 7.2, false, { width: cardWidth - 14 });

  const shipX = LEFT + cardWidth + gap;
  drawText(page, "SHIP TO", shipX + 7, cardTop + 6, 7, true, { color: [0.35, 0.38, 0.42] });
  drawText(page, buyer.name, shipX + 7, cardTop + 17, 8.5, true, { width: cardWidth - 14 });
  drawText(page, invoice.shipping.address || "-", shipX + 7, cardTop + 29, 7.2, false, { width: cardWidth - 14 });
  drawText(page, invoice.shipping.state ? `State: ${invoice.shipping.state}` : " ", shipX + 7, cardTop + 42, 7.2, false, { width: cardWidth - 14 });

  drawText(
    page,
    `Place of supply: ${placeOfSupply}  |  ${supplyType === "INTER_STATE" ? "Inter-State / IGST" : "Intra-State / CGST + SGST"}  |  ${invoice.transactionType}`,
    LEFT,
    153,
    7.5,
    false,
    { width: CONTENT_WIDTH, color: [0.29, 0.32, 0.36] }
  );
  return 169;
}

function drawTableHeader(page, top) {
  const rowHeight = 23;
  drawRect(page, LEFT, top, CONTENT_WIDTH, rowHeight, [0.93, 0.94, 0.96], [0.80, 0.82, 0.85]);
  let x = LEFT;
  for (let index = 0; index < COLUMN_WIDTHS.length; index += 1) {
    const width = COLUMN_WIDTHS[index];
    const labels = wrapText(COLUMN_TITLES[index], Math.max(5, Math.floor(width / 4.2)));
    labels.forEach((label, lineIndex) => {
      drawText(page, label, x + 3, top + 5 + lineIndex * 8, 7, true, {
        width: width - 6,
        align: index > 1 ? "right" : "left",
        color: [0.28, 0.31, 0.36],
      });
    });
    x += width;
  }
  return top + rowHeight;
}

function rowValues(item, currency) {
  return [
    `${item.product?.name || "Item"}${item.quantityReturned > 0 ? ` (-${item.quantityReturned} returned)` : ""}`,
    item.hsnCode || "-",
    String(item.quantity ?? "-"),
    formatPdfMoney(item.unitPrice, currency),
    formatPdfMoney(item.taxableValue ?? item.lineTotal, currency),
    `${Number(item.taxRate || 0)}%`,
    formatPdfMoney(item.taxAmount, currency),
    formatPdfMoney(item.lineTotal, currency),
  ];
}

function drawItemRow(page, item, top, currency) {
  const values = rowValues(item, currency);
  const wrapped = values.map((value, cellIndex) =>
    wrapText(value, Math.max(4, Math.floor((COLUMN_WIDTHS[cellIndex] - 8) / 3.8)))
  );
  const lineCount = Math.max(...wrapped.map((lines) => lines.length));
  const rowHeight = Math.max(21, lineCount * 8 + 8);
  drawRect(page, LEFT, top, CONTENT_WIDTH, rowHeight, [1, 1, 1], [0.86, 0.87, 0.89]);
  let x = LEFT;
  for (let cellIndex = 0; cellIndex < COLUMN_WIDTHS.length; cellIndex += 1) {
    const width = COLUMN_WIDTHS[cellIndex];
    wrapped[cellIndex].forEach((line, lineIndex) => {
      drawText(page, line, x + 3, top + 4 + lineIndex * 8, 7, cellIndex === 7, {
        width: width - 6,
        align: cellIndex > 1 ? "right" : "left",
      });
    });
    if (cellIndex > 0) drawLine(page, x, top, x, top + rowHeight, [0.86, 0.87, 0.89]);
    x += width;
  }
  return top + rowHeight;
}

function drawSummary(page, invoice, top) {
  const { sale, currency, totalAmount, paidAmount, balanceDue } = invoice;
  const leftWidth = 330;
  const gap = 10;
  const rightWidth = CONTENT_WIDTH - leftWidth - gap;
  const rightX = LEFT + leftWidth + gap;
  const totalHeight = 108;
  drawRect(page, LEFT, top, leftWidth, totalHeight, [0.98, 0.98, 0.99], [0.84, 0.86, 0.89]);
  drawRect(page, rightX, top, rightWidth, totalHeight, [1, 1, 1], [0.84, 0.86, 0.89]);

  drawText(page, "AMOUNT IN WORDS", LEFT + 8, top + 8, 7, true, { color: [0.35, 0.38, 0.42] });
  const wordLines = wrapText(amountToIndianWords(totalAmount), 63);
  wordLines.slice(0, 2).forEach((line, index) => {
    drawText(page, line, LEFT + 8, top + 20 + index * 9, 7.5, true);
  });
  drawText(page, "PAYMENT DETAILS", LEFT + 8, top + 45, 7, true, { color: [0.35, 0.38, 0.42] });
  drawText(page, `Method: ${invoice.paymentMethod}`, LEFT + 8, top + 57, 7.5, false, {
    width: leftWidth - 16,
  });
  if (invoice.paymentReferences.length) {
    drawText(page, `Reference: ${invoice.paymentReferences.join(", ")}`, LEFT + 8, top + 69, 7.5, false, {
      width: leftWidth - 16,
    });
  }
  drawText(page, `Paid: ${formatPdfMoney(paidAmount, currency)}  |  Balance due: ${formatPdfMoney(balanceDue, currency)}`, LEFT + 8, top + (invoice.paymentReferences.length ? 81 : 69), 7.5, false, {
    width: leftWidth - 16,
  });
  drawText(page, "Thank you for your business.", LEFT + 8, top + (invoice.paymentReferences.length ? 96 : 90), 7, false, { color: [0.36, 0.39, 0.43] });

  const totals = [
    ["Subtotal", sale.subtotalAmount],
    ...(Number(sale.discountAmount || 0) > 0 ? [["Discount", -Number(sale.discountAmount)]] : []),
    ["Taxable amount", sale.taxableAmount],
    ...(invoice.supplyType === "INTER_STATE"
      ? [["IGST", sale.igstAmount ?? sale.taxAmount]]
      : [["CGST", sale.cgstAmount], ["SGST", sale.sgstAmount]]),
    ...(invoice.roundingAdjustment ? [["Rounding", invoice.roundingAdjustment]] : []),
  ];
  let lineTop = top + 8;
  for (const [label, value] of totals) {
    drawText(page, label, rightX + 7, lineTop, 7.2, false, { color: [0.35, 0.38, 0.42] });
    drawText(page, formatPdfMoney(Math.abs(Number(value || 0)), currency), rightX + 7, lineTop, 7.2, false, {
      width: rightWidth - 14,
      align: "right",
    });
    if (label === "Discount" && Number(value) < 0) {
      drawText(page, "-", rightX + 7, lineTop, 7.2, false);
    }
    lineTop += 12;
  }
  drawLine(page, rightX + 7, lineTop + 1, rightX + rightWidth - 7, lineTop + 1);
  drawText(page, "GRAND TOTAL", rightX + 7, lineTop + 5, 8, true);
  drawText(page, formatPdfMoney(totalAmount, currency), rightX + 7, lineTop + 5, 8, true, {
    width: rightWidth - 14,
    align: "right",
  });

  return top + totalHeight;
}

export function buildPosInvoicePdfBuffer(detail, business = {}) {
  const invoice = getPosInvoiceData(detail, business);
  const pages = [];
  let page = [];
  let y = drawInvoiceHeader(page, invoice);
  y = drawTableHeader(page, y);

  if (invoice.items.length === 0) {
    y = drawItemRow(page, { product: { name: "No line items" } }, y, invoice.currency);
  } else {
    for (let index = 0; index < invoice.items.length; index += 1) {
      const item = invoice.items[index];
      const values = rowValues(item, invoice.currency);
      const maxLineCount = Math.max(
        ...values.map((value, cellIndex) =>
          wrapText(value, Math.max(4, Math.floor((COLUMN_WIDTHS[cellIndex] - 8) / 3.8))).length
        )
      );
      const rowHeight = Math.max(21, maxLineCount * 8 + 8);
      if (y + rowHeight > CONTENT_BOTTOM - SUMMARY_RESERVE) {
        pages.push(page.join("\n"));
        page = [];
        drawInvoiceHeader(page, invoice, true);
        y = drawTableHeader(page, 105);
      }
      y = drawItemRow(page, item, y, invoice.currency);
    }
  }

  if (y + 108 > CONTENT_BOTTOM) {
    pages.push(page.join("\n"));
    page = [];
    drawInvoiceHeader(page, invoice, true);
    y = drawTableHeader(page, 105);
  }
  drawSummary(page, invoice, y + 6);
  pages.push(page.join("\n"));
  return buildPdfBufferFromPageStreams(pages);
}
