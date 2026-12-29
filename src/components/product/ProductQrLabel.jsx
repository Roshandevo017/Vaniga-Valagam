"use client";

import QRCode from "qrcode";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatPrice(amount, currency = "INR") {
  const num = Number(amount || 0);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `₹${num.toFixed(2)}`;
  }
}

export async function generateQrDataUrl(targetUrl, options = {}) {
  return QRCode.toDataURL(targetUrl, {
    width: options.width || 320,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: options.darkColor || "#0f172a",
      light: "#ffffff",
    },
  });
}

export function getLabelDimensions(layout = "medium") {
  switch (String(layout).toLowerCase()) {
    case "small":
      return { width: "220px", qrSize: 82, titleSize: "11px", priceSize: "13px", label: "Small Sticker (50×30mm)" };
    case "large":
      return { width: "380px", qrSize: 150, titleSize: "18px", priceSize: "24px", label: "Large Shelf Label (100×65mm)" };
    default:
      return { width: "300px", qrSize: 112, titleSize: "14px", priceSize: "18px", label: "Medium Product Label (75×50mm)" };
  }
}

/**
 * React preview card for a branded modern retail QR label.
 */
export function ProductQrLabelPreview({
  product,
  business,
  qrDataUrl,
  layout = "medium",
  settings = {},
}) {
  const brandColor = settings.brandColor || "#0f766e";
  const showPrice = settings.showPriceOnLabel !== false;
  const showImage = settings.showImageOnLabel !== false;
  const showDesc = Boolean(settings.showDescriptionOnLabel);
  const dims = getLabelDimensions(layout);

  return (
    <div
      className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden mx-auto"
      style={{ width: dims.width, maxWidth: "100%" }}
    >
      <div
        className="px-3 py-2 text-white flex items-center gap-2"
        style={{ backgroundColor: brandColor }}
      >
        {business?.logoUrl ? (
          <img
            src={business.logoUrl}
            alt={business?.name || "Store"}
            className="w-6 h-6 rounded-md object-cover bg-white p-0.5 shrink-0"
          />
        ) : null}
        <span className="text-xs font-bold tracking-wide truncate">
          {business?.name || "Store"}
        </span>
      </div>

      <div className={`p-3 ${layout === "small" ? "space-y-1.5" : "space-y-2.5"}`}>
        <div className="flex items-start gap-2.5">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR for ${product?.name || "product"}`}
              className="rounded-lg border border-slate-200 bg-white shrink-0"
              style={{ width: dims.qrSize, height: dims.qrSize }}
            />
          ) : (
            <div
              className="rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[10px] text-slate-400 shrink-0"
              style={{ width: dims.qrSize, height: dims.qrSize }}
            >
              No QR
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <p
              className="font-bold text-slate-900 leading-tight line-clamp-2"
              style={{ fontSize: dims.titleSize }}
            >
              {product?.name || "Product Name"}
            </p>
            {product?.sku && (
              <p className="text-[10px] font-mono text-slate-500 truncate">
                SKU: {product.sku}
              </p>
            )}
            {showPrice && (
              <p
                className="font-extrabold leading-none pt-0.5"
                style={{ fontSize: dims.priceSize, color: brandColor }}
              >
                {formatPrice(product?.sellingPrice, business?.currency)}
              </p>
            )}
            {showDesc && product?.description && layout !== "small" && (
              <p className="text-[10px] text-slate-600 line-clamp-2 leading-snug">
                {product.description}
              </p>
            )}
          </div>
        </div>

        {showImage && product?.imageUrl && layout === "large" && (
          <div className="h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-100">
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-400">
          <span>Scan for live price</span>
          <span className="font-mono">/{product?.unit || "PCS"}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Generates and opens a print-ready PDF label sheet (single or bulk).
 */
export async function openPrintableQrLabelSheet({
  items,
  business,
  layout = "medium",
  origin,
}) {
  const safeOrigin = String(origin || window.location.origin).replace(/\/+$/, "");
  const isSmall = layout === "small";
  const isLarge = layout === "large";
  const gridCols = isSmall ? 3 : isLarge ? 1 : 2;
  const qrSize = isSmall ? 92 : isLarge ? 160 : 120;

  const cardsHtml = [];
  for (const item of items) {
    if (!item?.qr?.qrRef) continue;
    const settings = item.qr.labelSettings || {};
    const brandColor = /^#[0-9a-fA-F]{6}$/.test(settings.brandColor || "")
      ? settings.brandColor
      : "#0f766e";
    const targetUrl = `${safeOrigin}/p/${encodeURIComponent(item.qr.qrRef)}`;
    const qrDataUrl = await generateQrDataUrl(targetUrl, {
      width: qrSize * 2,
      darkColor: "#0f172a",
    });

    const showPrice = settings.showPriceOnLabel !== false;
    const showDesc = Boolean(settings.showDescriptionOnLabel) && !isSmall;
    const showImage = settings.showImageOnLabel !== false && isLarge && item.product.imageUrl;

    cardsHtml.push(`
      <div class="label-card">
        <div class="label-header" style="background:${escapeHtml(brandColor)}">
          ${business?.logoUrl ? `<img src="${escapeHtml(business.logoUrl)}" class="biz-logo" alt="" />` : ""}
          <span class="biz-name">${escapeHtml(business?.name || "")}</span>
        </div>
        <div class="label-body">
          <div class="row">
            <img src="${qrDataUrl}" class="qr" style="width:${qrSize}px;height:${qrSize}px" alt="QR" />
            <div class="meta">
              <div class="pname">${escapeHtml(item.product.name)}</div>
              ${item.product.sku ? `<div class="sku">SKU: ${escapeHtml(item.product.sku)}</div>` : ""}
              ${showPrice ? `<div class="price" style="color:${escapeHtml(brandColor)}">${escapeHtml(formatPrice(item.product.sellingPrice, business?.currency))}</div>` : ""}
              ${showDesc && item.product.description ? `<div class="desc">${escapeHtml(item.product.description.slice(0, 120))}</div>` : ""}
            </div>
          </div>
          ${showImage ? `<img src="${escapeHtml(item.product.imageUrl)}" class="pimg" alt="" />` : ""}
          <div class="foot">
            <span>Scan for live price &amp; details</span>
            <span>/${escapeHtml(item.product.unit || "PCS")}</span>
          </div>
        </div>
      </div>
    `);
  }

  if (cardsHtml.length === 0) {
    throw new Error("No selected products have active QR codes.");
  }

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Product QR Labels — ${escapeHtml(business?.name || "Store")}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; padding: 16px; background: #fff; color: #0f172a; }
    .toolbar { margin-bottom: 16px; display: flex; gap: 10px; align-items: center; }
    .toolbar button { background: #0f766e; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(${gridCols}, minmax(0, 1fr)); gap: 12px; }
    .label-card { border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
    .label-header { color: #fff; padding: 6px 10px; display: flex; align-items: center; gap: 6px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .biz-logo { width: 20px; height: 20px; border-radius: 4px; background: #fff; object-fit: cover; }
    .biz-name { font-size: 11px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .label-body { padding: 10px; }
    .row { display: flex; gap: 10px; align-items: flex-start; }
    .qr { border: 1px solid #e2e8f0; border-radius: 6px; flex-shrink: 0; }
    .meta { min-width: 0; flex: 1; }
    .pname { font-size: ${isSmall ? "11px" : isLarge ? "18px" : "13px"}; font-weight: 700; line-height: 1.25; }
    .sku { font-size: 10px; color: #64748b; font-family: monospace; margin-top: 2px; }
    .price { font-size: ${isSmall ? "13px" : isLarge ? "24px" : "17px"}; font-weight: 800; margin-top: 4px; }
    .desc { font-size: 10px; color: #475569; margin-top: 4px; line-height: 1.3; }
    .pimg { width: 100%; height: 90px; object-fit: cover; border-radius: 8px; margin-top: 8px; border: 1px solid #e2e8f0; }
    .foot { border-top: 1px solid #f1f5f9; margin-top: 8px; padding-top: 5px; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; }
    @media print {
      body { padding: 0; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button onclick="window.print()">Print / Save as PDF</button>
    <span style="font-size:12px;color:#475569;">${cardsHtml.length} label(s) · ${escapeHtml(getLabelDimensions(layout).label)}</span>
  </div>
  <div class="grid">${cardsHtml.join("")}</div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=960,height=720");
  if (!win) {
    throw new Error("Pop-up blocked. Please allow pop-ups to print QR labels.");
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
