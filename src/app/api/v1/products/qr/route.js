import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { listProductsForBusiness } from "@/lib/product/service";
import {
  getQrPermissionsForSession,
  listQrMapForBusiness,
  recordQrAuditEvent,
} from "@/lib/product/qrService";

const Q_GET_BUSINESS_FOR_LABELS = `
  query GetBusinessForQrLabels($id: UUID!) {
    business(id: $id) {
      id
      name
      logoUrl
      phone
      email
      addressLine1
      city
      state
      postalCode
      currency
    }
  }
`;

export async function GET(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getQrPermissionsForSession(session);
  if (!perms.canRead) {
    return apiError("FORBIDDEN", "You do not have permission to view product QR codes.", 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const qrStatusFilter = String(searchParams.get("qrStatus") || "all").toLowerCase();

    const [productResult, qrMap, bizData] = await Promise.all([
      listProductsForBusiness(session.business.id, {
        search: searchParams.get("q") || "",
        categoryId: searchParams.get("categoryId") || "all",
        branchId: searchParams.get("branchId") || "all",
        status: searchParams.get("status") || "all",
        page: 1,
        pageSize: 50,
        restrictToAuthorized: !perms.isBusinessWide,
        authorizedBranchIds: (session.authorizedBranches || []).map((b) => b.id),
      }),
      listQrMapForBusiness(session.business.id),
      executeAdminGraphql(Q_GET_BUSINESS_FOR_LABELS, { id: session.business.id }),
    ]);

    let items = (productResult.products || []).map((product) => ({
      product,
      qr: qrMap[product.id] || null,
    }));

    if (qrStatusFilter === "active") {
      items = items.filter((item) => item.qr?.status === "ACTIVE");
    } else if (qrStatusFilter === "missing") {
      items = items.filter((item) => !item.qr || item.qr.status !== "ACTIVE");
    } else if (qrStatusFilter === "deactivated") {
      items = items.filter((item) => item.qr?.status === "DEACTIVATED");
    }

    const summary = {
      totalProducts: (productResult.products || []).length,
      withActiveQr: (productResult.products || []).filter((p) => qrMap[p.id]?.status === "ACTIVE").length,
      missingQr: (productResult.products || []).filter((p) => !qrMap[p.id] || qrMap[p.id]?.status !== "ACTIVE").length,
    };

    const biz = bizData?.business || session.business;

    return apiSuccess({
      items,
      categories: productResult.categories || [],
      summary,
      business: {
        name: biz?.name || session.business?.name || "",
        logoUrl: biz?.logoUrl || null,
        phone: biz?.phone || null,
        email: biz?.email || null,
        addressLine1: biz?.addressLine1 || null,
        city: biz?.city || null,
        state: biz?.state || null,
        postalCode: biz?.postalCode || null,
        currency: biz?.currency || "INR",
      },
      permissions: perms,
    });
  } catch (err) {
    console.error("GET /api/v1/products/qr failed:", err);
    return apiError("DATA_CONNECT_ERROR", "Unable to load product QR directory.", 503);
  }
}

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getQrPermissionsForSession(session);
  if (!perms.canPrint) {
    return apiError("FORBIDDEN", "You do not have permission to export QR labels.", 403);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const action = String(body.action || "BULK_EXPORT").toUpperCase();
  const productIds = Array.isArray(body.productIds) ? body.productIds.slice(0, 100) : [];
  const format = String(body.format || "PDF").toUpperCase();
  const layout = String(body.layout || "MEDIUM").toUpperCase();

  await recordQrAuditEvent({
    actorUserId: session.user?.id || null,
    businessId: session.business.id,
    businessName: session.business.name || null,
    action: action === "PRINT" ? "QR_LABEL_PRINTED" : "QR_BULK_EXPORTED",
    summary: `${action} ${productIds.length} product QR label(s) as ${format} (${layout})`,
    metadata: {
      count: productIds.length,
      format,
      layout,
      productIds,
    },
  });

  return apiSuccess({ logged: true });
}
