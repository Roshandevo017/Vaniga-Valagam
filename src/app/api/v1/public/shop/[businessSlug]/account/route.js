import { NextResponse } from "next/server";
import { getCustomerServerSession } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import {
  buildPendingCustomerPhone,
  resolveStoreCustomer,
  sanitizeCustomerPhone,
} from "@/lib/shop/customer-identity";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";

export async function GET(_request, { params }) {
  const { businessSlug } = await params;
  const shopRes = await getPublicShopBySlug(businessSlug);
  if (!shopRes.ok) {
    return NextResponse.json({ error: "Storefront not found" }, { status: 404 });
  }
  const session = await getCustomerServerSession();
  if (!session?.authenticated || session.impersonation?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const businessId = shopRes.data.shop.businessId;
  const matched = await resolveStoreCustomer(session, businessId);
  if (!matched) {
    return NextResponse.json({
      customer: {
        fullName: session.user.fullName || "",
        email: session.user.email || "",
        phone: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "India",
      },
    });
  }

  const data = await query(
    `query GetStoreCustomerProfile($id: UUID!, $businessId: UUID!) {
      customers(where: { id: { eq: $id }, businessId: { eq: $businessId }, isActive: { eq: true } }, limit: 1) {
        id fullName email phone addressLine1 city state postalCode
      }
    }`,
    { id: matched.id, businessId }
  );

  const c = data.customers?.[0];
  return NextResponse.json({
    customer: c
      ? { ...c, phone: sanitizeCustomerPhone(c.phone) }
      : {
          fullName: session.user.fullName || "",
          email: session.user.email || "",
          phone: sanitizeCustomerPhone(session.user.phone),
          addressLine1: "",
          addressLine2: "",
          city: "",
          state: "",
          postalCode: "",
          country: "India",
        },
  });
}

export async function PATCH(request, { params }) {
  const { businessSlug } = await params;
  const shopRes = await getPublicShopBySlug(businessSlug);
  if (!shopRes.ok) {
    return NextResponse.json({ error: "Storefront not found" }, { status: 404 });
  }
  const session = await getCustomerServerSession();
  if (!session?.authenticated || session.impersonation?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const fullName = String(body.fullName || "").trim().slice(0, 120);
  const rawPhone = sanitizeCustomerPhone(body.phone).slice(0, 30);
  const addressLine1 = String(body.addressLine1 || "").trim().slice(0, 200);
  const addressLine2 = String(body.addressLine2 || "").trim().slice(0, 200);
  const city = String(body.city || "").trim().slice(0, 80);
  const state = String(body.state || "").trim().slice(0, 80);
  const postalCode = String(body.postalCode || "").trim().slice(0, 20);
  const country = String(body.country || "India").trim().slice(0, 60) || "India";

  if (!fullName) {
    return NextResponse.json({ error: "Full name is required" }, { status: 400 });
  }

  const businessId = shopRes.data.shop.businessId;
  const matched = await resolveStoreCustomer(session, businessId);
  const phoneToPersist = rawPhone || matched?.phone || buildPendingCustomerPhone(session.user.id);

  if (matched) {
    await query(
      `mutation UpdateStoreCustomerProfile(
        $id: UUID!,
        $businessId: UUID!,
        $fullName: String!,
        $phone: String!,
        $addressLine1: String!,
        $city: String!,
        $state: String!,
        $postalCode: String!
      ) {
        customer_updateMany(
          where: { id: { eq: $id }, businessId: { eq: $businessId } },
          data: {
            fullName: $fullName,
            phone: $phone,
            addressLine1: $addressLine1,
            city: $city,
            state: $state,
            postalCode: $postalCode,
            updatedAt_expr: "request.time"
          }
        )
      }`,
      {
        id: matched.id,
        businessId,
        fullName,
        phone: phoneToPersist,
        addressLine1,
        city,
        state,
        postalCode,
      }
    );
  } else {
    await query(
      `mutation CreateStoreCustomerProfile(
        $businessId: UUID!,
        $authUserId: UUID!,
        $fullName: String!,
        $email: String!,
        $phone: String!,
        $addressLine1: String!,
        $city: String!,
        $state: String!,
        $postalCode: String!
      ) {
        customer_insert(data: {
          businessId: $businessId,
          authUserId: $authUserId,
          fullName: $fullName,
          email: $email,
          phone: $phone,
          addressLine1: $addressLine1,
          city: $city,
          state: $state,
          postalCode: $postalCode,
          isActive: true
        })
      }`,
      {
        businessId,
        authUserId: session.user.id,
        fullName,
        email: session.user.email || "",
        phone: phoneToPersist,
        addressLine1,
        city,
        state,
        postalCode,
      }
    );
  }

  return NextResponse.json({
    ok: true,
    customer: {
      fullName,
      email: session.user.email || "",
      phone: rawPhone,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
    },
  });
}
