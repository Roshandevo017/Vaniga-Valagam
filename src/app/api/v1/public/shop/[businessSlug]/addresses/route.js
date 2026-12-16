import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCustomerServerSession } from "@/lib/auth/session";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { resolveStoreCustomer } from "@/lib/shop/customer-identity";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import {
  deleteAddressFromList,
  parseCustomerPreferencesAndAddresses,
  serializeCustomerPreferencesAndAddresses,
  setDefaultAddressInList,
  upsertAddressInList,
  validateAddressInput,
} from "@/lib/shop/address-book";

async function loadScopedCustomer(session, businessId) {
  const matched = await resolveStoreCustomer(session, businessId);
  if (!matched) return null;
  const data = await query(
    `query GetCustomerAddressBook($id: UUID!, $businessId: UUID!) {
      customers(where: { id: { eq: $id }, businessId: { eq: $businessId }, isActive: { eq: true } }, limit: 1) {
        id fullName email phone addressLine1 city state postalCode communicationPreferencesJson
      }
    }`,
    { id: matched.id, businessId }
  );
  return data.customers?.[0] || null;
}

async function persistCustomerAddresses(customer, businessId, preferences, rawPrefs, addresses) {
  const nextJson = serializeCustomerPreferencesAndAddresses(rawPrefs, preferences, addresses);
  const def = addresses.find((a) => a.isDefault) || addresses[0] || null;
  await query(
    `mutation UpdateCustomerAddressBook(
      $id: UUID!,
      $businessId: UUID!,
      $communicationPreferencesJson: String!,
      $addressLine1: String,
      $city: String,
      $state: String,
      $postalCode: String
    ) {
      customer_updateMany(
        where: { id: { eq: $id }, businessId: { eq: $businessId } },
        data: {
          communicationPreferencesJson: $communicationPreferencesJson,
          addressLine1: $addressLine1,
          city: $city,
          state: $state,
          postalCode: $postalCode,
          updatedAt_expr: "request.time"
        }
      )
    }`,
    {
      id: customer.id,
      businessId,
      communicationPreferencesJson: nextJson,
      addressLine1: def ? def.line1 : customer.addressLine1 || null,
      city: def ? def.city : customer.city || null,
      state: def ? def.state : customer.state || null,
      postalCode: def ? def.postalCode : customer.postalCode || null,
    }
  );
}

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
  if (shopRes.data.shop.specs?.customerFeatures?.addressBook === false) {
    return NextResponse.json({ error: "Address book is disabled for this storefront." }, { status: 403 });
  }

  const customer = await loadScopedCustomer(session, shopRes.data.shop.businessId);
  if (!customer) {
    return NextResponse.json({ addresses: [], defaultAddressId: null });
  }
  const { addresses } = parseCustomerPreferencesAndAddresses(
    customer.communicationPreferencesJson,
    customer
  );
  const defaultAddress = addresses.find((a) => a.isDefault) || addresses[0] || null;
  return NextResponse.json({
    addresses,
    defaultAddressId: defaultAddress?.id || null,
  });
}

export async function POST(request, { params }) {
  const { businessSlug } = await params;
  const shopRes = await getPublicShopBySlug(businessSlug);
  if (!shopRes.ok) {
    return NextResponse.json({ error: "Storefront not found" }, { status: 404 });
  }
  const session = await getCustomerServerSession();
  if (!session?.authenticated || session.impersonation?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (shopRes.data.shop.specs?.customerFeatures?.addressBook === false) {
    return NextResponse.json({ error: "Address book is disabled for this storefront." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const check = validateAddressInput(body);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 422 });
  }

  const businessId = shopRes.data.shop.businessId;
  let customer = await loadScopedCustomer(session, businessId);
  if (!customer) {
    const newId = crypto.randomUUID();
    const { addresses } = upsertAddressInList([], { ...body, isDefault: true });
    const def = addresses[0];
    const json = serializeCustomerPreferencesAndAddresses({}, { orderUpdates: true }, addresses);
    await query(
      `mutation CreateCustomerWithAddress(
        $id: UUID!, $businessId: UUID!, $authUserId: UUID!,
        $fullName: String!, $email: String, $phone: String!,
        $addressLine1: String, $city: String, $state: String, $postalCode: String,
        $communicationPreferencesJson: String!
      ) {
        customer_insert(data: {
          id: $id, businessId: $businessId, authUserId: $authUserId,
          fullName: $fullName, email: $email, phone: $phone,
          addressLine1: $addressLine1, city: $city, state: $state, postalCode: $postalCode,
          communicationPreferencesJson: $communicationPreferencesJson, isActive: true
        })
      }`,
      {
        id: newId,
        businessId,
        authUserId: session.user.id,
        fullName: def.fullName || session.user.fullName || "Customer",
        email: session.user.email || null,
        phone: def.phone,
        addressLine1: def.line1,
        city: def.city,
        state: def.state,
        postalCode: def.postalCode,
        communicationPreferencesJson: json,
      }
    );
    return NextResponse.json({ ok: true, addresses, address: def }, { status: 201 });
  }

  const parsed = parseCustomerPreferencesAndAddresses(customer.communicationPreferencesJson, customer);
  const upserted = upsertAddressInList(parsed.addresses, { ...body, id: undefined });
  if (!upserted.ok) {
    return NextResponse.json({ error: upserted.error }, { status: 422 });
  }
  await persistCustomerAddresses(customer, businessId, parsed.preferences, parsed.raw, upserted.addresses);
  return NextResponse.json({ ok: true, addresses: upserted.addresses, address: upserted.address }, { status: 201 });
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
  if (shopRes.data.shop.specs?.customerFeatures?.addressBook === false) {
    return NextResponse.json({ error: "Address book is disabled for this storefront." }, { status: 403 });
  }

  const businessId = shopRes.data.shop.businessId;
  const customer = await loadScopedCustomer(session, businessId);
  if (!customer) {
    return NextResponse.json({ error: "Customer profile not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = parseCustomerPreferencesAndAddresses(customer.communicationPreferencesJson, customer);

  let nextAddresses;
  if (body.action === "SET_DEFAULT") {
    const res = setDefaultAddressInList(parsed.addresses, body.id);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 404 });
    nextAddresses = res.addresses;
  } else {
    if (!body.id) {
      return NextResponse.json({ error: "Address ID is required." }, { status: 400 });
    }
    const check = validateAddressInput(body);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 422 });
    const exists = parsed.addresses.some((a) => a.id === String(body.id));
    if (!exists) return NextResponse.json({ error: "Address not found." }, { status: 404 });
    const res = upsertAddressInList(parsed.addresses, body);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 422 });
    nextAddresses = res.addresses;
  }

  await persistCustomerAddresses(customer, businessId, parsed.preferences, parsed.raw, nextAddresses);
  return NextResponse.json({ ok: true, addresses: nextAddresses });
}

export async function DELETE(request, { params }) {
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
  const customer = await loadScopedCustomer(session, businessId);
  if (!customer) {
    return NextResponse.json({ error: "Customer profile not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const body = await request.json().catch(() => ({}));
  const id = searchParams.get("id") || body?.id;
  const parsed = parseCustomerPreferencesAndAddresses(customer.communicationPreferencesJson, customer);
  const res = deleteAddressFromList(parsed.addresses, id);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 404 });
  }

  await persistCustomerAddresses(customer, businessId, parsed.preferences, parsed.raw, res.addresses);
  return NextResponse.json({ ok: true, addresses: res.addresses });
}
