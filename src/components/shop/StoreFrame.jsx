import { notFound } from "next/navigation";
import { getPublicShopBySlug } from "@/lib/shop/public-service";
import { getCustomerServerSession } from "@/lib/auth/session";
import { executeAdminGraphql as query } from "@/lib/firebase/dataconnectAdmin";
import {
  checkPickupEntitlement,
  getBusinessPickupSettings,
  getGlobalPickupPolicy,
} from "@/lib/pickup/service";
import Discovery from "./discovery/Discovery";

async function shopper(businessId) {
  const session = await getCustomerServerSession();
  if (!session?.authenticated || session.impersonation?.active) return {};
  const result = await query(
    `query StoreAccount($businessId: UUID!, $userId: UUID!) {
      customers(where: {businessId:{eq:$businessId}, authUserId:{eq:$userId}, isActive:{eq:true}}, limit:2) { id }
    }`,
    { businessId, userId: session.user.id },
  );
  if (result.customers?.length !== 1) {
    return {
      signedIn: true,
      customerName: session.user.fullName || "",
      customerEmail: session.user.email || "",
    };
  }
  const data = await query(
    `query ShopperHistory($businessId: UUID!, $customerId: UUID!) {
      customerWishlists(where:{businessId:{eq:$businessId},customerId:{eq:$customerId},isActive:{eq:true}}){productId}
    }`,
    { businessId, customerId: result.customers[0].id },
  );
  return {
    signedIn: true,
    customerName: session.user.fullName || "",
    customerEmail: session.user.email || "",
    saved: (data.customerWishlists || []).map((w) => w.productId),
  };
}

export default async function StoreFrame({
  slug,
  searchParams,
  home = false,
  detail,
  children,
}) {
  const params = await searchParams;
  // One Business = One Storefront = Multiple Branches (always load published products across all active branches)
  const result = await getPublicShopBySlug(slug, null, true);
  if (!result.ok) {
    if (result.status >= 500) throw new Error("Store temporarily unavailable");
    notFound();
  }
  const { shop, products } = result.data;
  const {
    shopName,
    tagline,
    description,
    logoUrl,
    faviconUrl,
    bannerUrl,
    storeType,
    branches,
    currency,
    contact,
    socialLinks,
    navPages,
    pages,
    categories,
    banners,
    carouselSettings,
    design,
    hasPublishedDesign,
    operations,
    deliveryConfig,
  } = shop;

  const needsCatalog = Boolean(home || detail);
  const [account, globalPickupPolicy, pickupSettings, pickupEntitlement] = await Promise.all([
    shopper(shop.businessId).catch(() => ({ unavailable: true })),
    needsCatalog ? getGlobalPickupPolicy().catch(() => ({ enabled: false })) : Promise.resolve({ enabled: false }),
    needsCatalog ? getBusinessPickupSettings(shop.businessId).catch(() => ({ enabled: false })) : Promise.resolve({ enabled: false }),
    needsCatalog ? checkPickupEntitlement(shop.businessId).catch(() => ({ allowed: false, planCode: "FREE" })) : Promise.resolve({ allowed: false, planCode: "FREE" }),
  ]);
  const pickup = {
    enabled: Boolean(globalPickupPolicy?.enabled && pickupSettings?.enabled && pickupEntitlement?.allowed),
    globalEnabled: Boolean(globalPickupPolicy?.enabled),
    businessEnabled: Boolean(pickupSettings?.enabled),
    planAllowed: Boolean(pickupEntitlement?.allowed),
    planCode: pickupEntitlement?.planCode || "FREE",
    reservationDurationHours: pickupSettings?.reservationDurationHours || 24,
    requireManualApproval: Boolean(pickupSettings?.requireManualApproval),
    allowCustomerCancellation: Boolean(pickupSettings?.allowCustomerCancellation),
    maxActivePerCustomer: pickupSettings?.maxActivePerCustomer || 3,
    maxQuantityPerReservation: pickupSettings?.maxQuantityPerReservation || 10,
    pickupInstructions:
      pickupSettings?.pickupInstructions ||
      "Please visit the selected physical branch with your Reservation ID and 6-digit OTP to complete payment and collect your items.",
  };
  const initial = {
    q: String(params?.q || ""),
    category: String(params?.category || ""),
    saved: params?.saved === "1",
  };

  const sourceProducts = !needsCatalog
    ? []
    : detail
      ? products.filter((p) => p.id === detail)
      : products;

  const catalog = sourceProducts.map(
    ({
      id,
      name,
      category,
      categoryId,
      brand,
      imageUrl,
      description: productDescription,
      galleryImages,
      sellingPrice,
      baseSellingPrice,
      attributes,
      variants,
      createdAt,
      isFeatured,
      isBestseller,
      branchAvailability,
    }) => ({
      id,
      name,
      category,
      categoryId,
      brand,
      imageUrl,
      sellingPrice,
      baseSellingPrice,
      attributes,
      createdAt,
      isFeatured,
      isBestseller,
      ...(id === detail || (hasPublishedDesign && design?.productCard?.showDescription)
        ? { description: productDescription }
        : {}),
      ...(id === detail ? { galleryImages } : {}),
      variants: (variants || [])
        .filter((v) => v && v.isActive !== false)
        .map((v) =>
          typeof v === "string"
            ? { name: v }
            : {
                name: v.name || v.label,
                color: v.color,
                size: v.size,
                storage: v.storage,
                ram: v.ram,
                shoeSize: v.shoeSize,
              }
        ),
      stock: (branchAvailability || []).map(
        ({ branchId, inStock, availableStock, status }) => ({
          branchId,
          inStock,
          availableStock,
          status,
        })
      ),
      branchAvailability: (branchAvailability || []).map(
        ({ branchId, branchName, inStock, availableStock, status }) => ({
          branchId,
          branchName,
          inStock,
          availableStock,
          status,
        })
      ),
    })
  );

  return (
    <Discovery
      key={JSON.stringify([slug, initial, detail, account.signedIn])}
      shop={{
        slug,
        shopName,
        tagline,
        description,
        logoUrl,
        faviconUrl,
        bannerUrl,
        storeType,
        branches,
        currency,
        contact,
        socialLinks,
        navPages,
        pages,
        categories,
        banners,
        carouselSettings,
        design,
        hasPublishedDesign,
        operations,
        deliveryConfig,
        pickup,
      }}
      products={catalog}
      account={account}
      initial={initial}
      home={home}
      detail={detail}
    >
      {children}
    </Discovery>
  );
}
