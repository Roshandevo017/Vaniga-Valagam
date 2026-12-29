import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { apiError, getServerSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/branch/service";
import { canAccessProductForSession, getProductById } from "@/lib/product/service";
import {
  buildPublicProductQrUrl,
  getActiveQrForProduct,
  getQrPermissionsForSession,
  sanitizeBrandColor,
} from "@/lib/product/qrService";

export async function GET(request, context) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getQrPermissionsForSession(session);
  if (!perms.canPrint && !perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to download product QR codes.", 403);
  }

  const { productId } = await context.params;
  if (!isValidUuid(productId)) {
    return apiError("VALIDATION_ERROR", "Invalid product ID format.", 422);
  }

  try {
    const product = await getProductById(productId);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    if (!canAccessProductForSession(session, product)) {
      return apiError("FORBIDDEN", "You do not have access to this product.", 403);
    }

    const qr = await getActiveQrForProduct(product.id, session.business.id);
    if (!qr) {
      return apiError("NOT_FOUND", "No active QR code assigned to this product.", 404);
    }

    const url = new URL(request.url);
    const format = String(url.searchParams.get("format") || "png").toLowerCase();
    const size = Math.min(Math.max(Number(url.searchParams.get("size")) || 512, 160), 1024);
    const download = url.searchParams.get("download") === "1";
    const darkColor = sanitizeBrandColor(url.searchParams.get("color") || "#0f172a");
    const targetUrl = buildPublicProductQrUrl(qr.qrRef, url.origin);
    const safeSku = String(product.sku || "product").replace(/[^A-Za-z0-9._-]/g, "_");

    if (format === "svg") {
      const svg = await QRCode.toString(targetUrl, {
        type: "svg",
        width: size,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: darkColor, light: "#ffffff" },
      });
      return new NextResponse(svg, {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "no-store",
          ...(download
            ? { "Content-Disposition": `attachment; filename="qr-${safeSku}.svg"` }
            : {}),
        },
      });
    }

    const buffer = await QRCode.toBuffer(targetUrl, {
      type: "png",
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: darkColor, light: "#ffffff" },
    });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        ...(download
          ? { "Content-Disposition": `attachment; filename="qr-${safeSku}.png"` }
          : {}),
      },
    });
  } catch (err) {
    console.error("GET /api/v1/products/[productId]/qr/render failed:", err);
    return apiError("QR_RENDER_ERROR", "Unable to render QR image.", 500);
  }
}
