/**
 * Minimal zero-dependency PDF 1.4 generator for A4 invoices/receipts.
 * Uses standard Type1 Helvetica and Helvetica-Bold fonts.
 */

export function escapePdfText(str) {
  return String(str ?? "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a valid PDF Buffer from an array of structured lines.
 * @param {Array<{ text: string, bold?: boolean, size?: number, yOffset?: number }>} lines
 * @returns {Buffer}
 */
export function buildSimplePdfBuffer(lines) {
  const ops = [];
  let y = 800;

  for (const item of lines) {
    if (item.divider) {
      y -= item.yOffset ?? 10;
      ops.push(`0.8 0.8 0.8 RG 0.5 w 48 ${y} m 547 ${y} l S`);
      y -= 10;
      continue;
    }

    const size = item.size ?? 10;
    const step = item.yOffset ?? size + 6;
    y -= step;
    if (y < 48) break;

    const font = item.bold ? "/F2" : "/F1";
    const text = escapePdfText(item.text);
    ops.push(`BT ${font} ${size} Tf 48 ${y} Td (${text}) Tj ET`);
  }

  return buildPdfBufferFromPageStreams([ops.join("\n")]);
}

export function buildPdfBufferFromPageStreams(pageStreams) {
  const pageIds = pageStreams.map((_, idx) => 5 + idx * 2);
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>\nendobj\n`,
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
  ];

  pageStreams.forEach((streamContent, idx) => {
    const pageId = pageIds[idx];
    const contentId = pageId + 1;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
