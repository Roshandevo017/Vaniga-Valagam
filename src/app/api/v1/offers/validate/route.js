import { apiError, apiSuccess, getServerSession } from "@/lib/auth/session";
import {
  evaluateOfferAgainstCart,
  findOfferByCode,
  getOfferAndLoyaltyPermissions,
} from "@/lib/loyalty/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const Q_PRODUCTS_FOR_OFFER = `
  query ProductsForOfferValidation($businessId: UUID!) {
    products(where: { businessId: { eq: $businessId } }) {
      id
      categoryId
      sellingPrice
      isActive
    }
  }
`;

const Q_CUSTOMER_FOR_OFFER = `
  query CustomerForOfferValidation($id: UUID!) {
    customer(id: $id) {
      id
      businessId
      segment
      loyaltyTier
      isActive
    }
  }
`;

export async function POST(request) {
  const session = await getServerSession();
  if (!session.authenticated) {
    return apiError("UNAUTHORIZED", "Authentication required.", 401);
  }
  if (!session.business?.id) {
    return apiError("FORBIDDEN", "No active business context associated with this account.", 403);
  }

  const perms = getOfferAndLoyaltyPermissions(session);
  if (!perms.canView) {
    return apiError("FORBIDDEN", "You do not have permission to validate offers.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const code = String(body?.code || "").trim().toUpperCase();
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!code || items.length === 0) {
    return apiError("VALIDATION_ERROR", "Offer code and cart items are required.", 422);
  }

  try {
    const offer = await findOfferByCode(session.business.id, code);
    if (!offer) {
      return apiError("NOT_FOUND", `Offer code "${code}" not found.`, 404);
    }

    let customer = null;
    if (body?.customerId) {
      const custRes = await executeAdminGraphql(Q_CUSTOMER_FOR_OFFER, {
        id: String(body.customerId).trim(),
      });
      if (!custRes?.customer || custRes.customer.businessId !== session.business.id) {
        return apiError("FORBIDDEN", "Selected customer does not belong to this business.", 403);
      }
      customer = custRes.customer;
    }

    const prodData = await executeAdminGraphql(Q_PRODUCTS_FOR_OFFER, {
      businessId: session.business.id,
    });
    const productMap = new Map((prodData?.products || []).map((p) => [p.id, p]));

    const cartLines = items.map((i) => {
      const p = productMap.get(i.productId);
      const qty = Math.max(0, Number(i.quantity || 0));
      const price = p ? Number(p.sellingPrice || 0) : 0;
      const gross = qty * price;
      const lineDisc = Math.min(gross, Math.max(0, Number(i.discountAmount || 0)));
      return { productId: i.productId, lineTotal: Math.max(0, gross - lineDisc) };
    });

    const evalResult = evaluateOfferAgainstCart(offer, cartLines, productMap, {
      customer,
    });
    if (!evalResult.valid) {
      return apiError("VALIDATION_ERROR", evalResult.message, 422);
    }

    return apiSuccess({
      offer: evalResult.offer,
      discountAmount: evalResult.discountAmount,
    });
  } catch {
    return apiError("DATA_CONNECT_ERROR", "Unable to validate offer.", 503);
  }
}
