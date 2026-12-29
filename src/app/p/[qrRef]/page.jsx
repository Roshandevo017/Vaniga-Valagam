import { headers } from "next/headers";
import { resolvePublicProductByQrRef } from "@/lib/product/qrService";
import {
  CheckCircle2,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldAlert,
  Store,
  XCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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

export async function generateMetadata({ params }) {
  const { qrRef } = await params;
  try {
    const result = await resolvePublicProductByQrRef(qrRef);
    if (!result.ok) {
      return {
        title: "Product Unavailable",
        robots: { index: false, follow: false },
      };
    }
    return {
      title: `${result.data.product.name} — ${result.data.business.name}`,
      description:
        result.data.product.description?.slice(0, 160) ||
        `View current product details and pricing from ${result.data.business.name}.`,
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Product Details",
      robots: { index: false, follow: false },
    };
  }
}

export default async function PublicProductQrPage({ params }) {
  await headers(); // Force dynamic rendering on every request
  const { qrRef } = await params;

  let result;
  try {
    result = await resolvePublicProductByQrRef(qrRef);
  } catch {
    result = {
      ok: false,
      message: "We could not load this product right now. Please try again shortly.",
    };
  }

  if (!result.ok) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Product Unavailable</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            {result.message || "This product QR code is invalid or no longer active."}
          </p>
          <p className="text-xs text-slate-400 mt-6">
            If you believe this is an error, please contact the store staff for assistance.
          </p>
        </div>
      </main>
    );
  }

  const { business, product } = result.data;
  const brandColor = business.brandColor || "#0f766e";
  const locationLine = business.location
    ? [
        business.location.addressLine1,
        business.location.city,
        business.location.state,
        business.location.postalCode,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <main className="min-h-screen bg-slate-50 py-6 px-4 sm:py-10">
      <div className="max-w-lg mx-auto">
        <article className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          {/* Branded Store Header */}
          <header
            className="px-5 py-4 text-white flex items-center gap-3"
            style={{ backgroundColor: brandColor }}
          >
            {business.logoUrl ? (
              <img
                src={business.logoUrl}
                alt={business.name}
                className="w-10 h-10 rounded-xl object-cover bg-white/95 p-0.5 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">
                Verified Store Product
              </p>
              <h2 className="text-base font-bold truncate">{business.name}</h2>
            </div>
          </header>

          {/* Product Image */}
          <div className="bg-slate-100 aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <Package className="w-14 h-14 stroke-[1.5]" />
                <span className="text-xs font-medium">No product image</span>
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="p-5 sm:p-6 space-y-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                  {product.name}
                </h1>
                {product.availability && (
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      product.availability.inStock
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}
                  >
                    {product.availability.inStock ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    {product.availability.label}
                  </span>
                )}
              </div>

              {product.sku && (
                <p className="text-xs font-mono text-slate-500 mt-1.5">
                  SKU: {product.sku}
                </p>
              )}

              <div className="mt-3 flex items-baseline gap-2">
                <span
                  className="text-3xl font-extrabold tracking-tight"
                  style={{ color: brandColor }}
                >
                  {formatPrice(product.sellingPrice, business.currency)}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  per {product.unit || "unit"}
                  {product.taxInclusive ? " (Incl. taxes)" : " (Plus applicable taxes)"}
                </span>
              </div>
            </div>

            {product.description && (
              <section className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Description
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </section>
            )}

            {product.specs && product.specs.length > 0 && (
              <section className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Specifications
                </h3>
                <dl className="grid grid-cols-2 gap-2">
                  {product.specs.map((spec) => (
                    <div
                      key={spec.label}
                      className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2"
                    >
                      <dt className="text-[11px] font-medium text-slate-500">
                        {spec.label}
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {(business.contact?.phone || business.contact?.email || locationLine) && (
              <section className="pt-4 border-t border-slate-100 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Store Information
                </h3>
                {locationLine && (
                  <p className="text-sm text-slate-600 flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{locationLine}</span>
                  </p>
                )}
                {business.contact?.phone && (
                  <a
                    href={`tel:${business.contact.phone}`}
                    className="text-sm font-medium text-slate-700 hover:underline flex items-center gap-2"
                  >
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{business.contact.phone}</span>
                  </a>
                )}
                {business.contact?.email && (
                  <a
                    href={`mailto:${business.contact.email}`}
                    className="text-sm font-medium text-slate-700 hover:underline flex items-center gap-2"
                  >
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{business.contact.email}</span>
                  </a>
                )}
              </section>
            )}
          </div>

          <footer className="bg-slate-50 px-5 py-3 border-t border-slate-100 text-center text-[11px] text-slate-500">
            Live price &amp; details provided by {business.name}. Final billing price is verified at checkout.
          </footer>
        </article>
      </div>
    </main>
  );
}
