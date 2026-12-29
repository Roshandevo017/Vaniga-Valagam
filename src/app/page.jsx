import { getPublicPlansPayload } from "@/lib/subscription/planCatalogStore";
import {
  Introduction,
  LandingFooter,
  Navigation,
  PricingAndFaq,
} from "@/components/storefront/Navigation";
import { LandingPreviewShowcase } from "@/components/storefront/LandingPreviewShowcase";
import {
  BentoShowcaseSection,
  ConnectedWorkspaceSection,
  ForestCtaSection,
  InteractiveModuleExplorer,
  TrustSecuritySection,
} from "@/components/storefront/SpatialSections";
import { RetailCarousel } from "@/components/storefront/RetailCarousel";
import { Workflow } from "@/components/storefront/Workflow";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Vaniga Valagam | Emerald Spatial Commerce & Enterprise Retail OS",
  description:
    "Manage counter POS billing, multi-branch inventory, CRM loyalty, suppliers, accounting, GST compliance, and your branded online storefront in Vaniga Valagam.",
};

export default async function HomePage() {
  let publicCatalog = {
    plans: [],
    trialPlans: [],
    paidMonthlyPlans: [],
    paidYearlyPlans: [],
    gstInfo: { configured: false, gstRate: null, supplierState: null, sacCode: null },
  };
  try {
    publicCatalog = await getPublicPlansPayload({ landingOnly: true });
  } catch (err) {
    console.error("HomePage failed to load authoritative plans:", err?.message || err);
  }

  return (
    <div id="home" className="min-h-screen bg-background text-ink">
      {/* 1. Floating Frosted-Glass Navigation */}
      <Navigation />

      <main>
        {/* 2. Asymmetric 55:45 Editorial Hero */}
        <section
          aria-label="Vaniga Valagam platform overview"
          className="vv-mesh-sage vv-grain relative overflow-hidden pt-10 pb-20 sm:pt-14 sm:pb-24 lg:min-h-[720px] lg:pt-16 lg:pb-28"
        >
          <div aria-hidden="true" className="vv-hero-grid pointer-events-none absolute inset-0 opacity-45" />
          <div className="relative mx-auto grid w-(--content-width) items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <Introduction />
            </div>
            <div className="lg:col-span-5">
              <LandingPreviewShowcase />
            </div>
          </div>
        </section>

        {/* 3. Business Problem & Solution */}
        <ConnectedWorkspaceSection />

        {/* 4. Interactive Module Explorer */}
        <InteractiveModuleExplorer />

        {/* 5. Signature 12-Column Bento Showcase */}
        <BentoShowcaseSection />

        {/* 6. Scroll-Driven Product Storytelling */}
        <section id="how-it-works" className="border-t border-border bg-background py-24 lg:py-32">
          <div id="workflow" className="mx-auto w-(--content-width) space-y-12">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                From Shelf to Sale
              </span>
              <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
                Follow how every sale keeps the entire business in sync.
              </h2>
            </div>
            <Workflow />
          </div>
        </section>

        {/* 7. Business Use Cases */}
        <RetailCarousel />

        {/* 8 & 10. Pricing & FAQ */}
        <PricingAndFaq
          publicPlans={publicCatalog.plans}
          trialPlans={publicCatalog.trialPlans}
          paidMonthlyPlans={publicCatalog.paidMonthlyPlans}
          paidYearlyPlans={publicCatalog.paidYearlyPlans}
          gstInfo={publicCatalog.gstInfo}
        />

        {/* 9. Trust & Security */}
        <TrustSecuritySection />

        {/* 11. Final Deep Forest CTA */}
        <ForestCtaSection />
      </main>

      {/* 12. Deep Forest Footer */}
      <LandingFooter year={new Date().getFullYear()} />
    </div>
  );
}
