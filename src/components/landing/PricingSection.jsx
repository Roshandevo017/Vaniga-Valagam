import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function PricingSection() {
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-16 border-y border-border bg-surface-muted py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="pricing-heading"
          eyebrow="Subscriptions"
          title="Review your plan in your workspace"
          description="Plan availability and billing details are managed in Vaniga Valagam. Sign in to review the subscription assigned to your business."
        />

        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <h3 className="text-lg font-semibold tracking-tight text-ink">
                Subscription management
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Review plan information, billing history, and subscription invoices from your account.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:min-w-40">
              <Button href="/login" variant="primary" size="md" className="w-full">
                Sign in
              </Button>
              <Button href="/register" variant="outline" size="md" className="w-full">
                Create an account
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
