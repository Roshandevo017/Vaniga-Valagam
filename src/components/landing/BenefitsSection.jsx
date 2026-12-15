import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";

const WORKSPACE_CAPABILITIES = [
  {
    title: "Sales and tax invoices",
    description: "Create POS sales, record payments, and generate invoices.",
  },
  {
    title: "Branch inventory",
    description: "Review stock, make adjustments, and manage transfers by branch.",
  },
  {
    title: "Purchases and suppliers",
    description: "Maintain supplier records and track purchase orders and receipts.",
  },
  {
    title: "Customer CRM",
    description: "Manage customer profiles, segments, loyalty points, and interactions.",
  },
  {
    title: "Business access",
    description: "Assign staff roles and branch access for workspace members.",
  },
  {
    title: "Reports and expenses",
    description: "Record expenses and review business activity in reports.",
  },
];

export function BenefitsSection() {
  return (
    <section
      id="benefits"
      aria-labelledby="benefits-heading"
      className="scroll-mt-16 border-t border-border bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <Badge tone="brand">Workspace overview</Badge>
            <h2
              id="benefits-heading"
              className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              The work areas your business uses, together
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-muted">
              Vaniga Valagam brings everyday retail records and workflows into a shared business workspace.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface-muted p-5 sm:p-6">
            <p className="text-xs font-semibold tracking-wide text-ink-subtle uppercase">
              Business workspace
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {WORKSPACE_CAPABILITIES.map((capability) => (
                <article
                  key={capability.title}
                  className="rounded-xl border border-border bg-surface p-4"
                >
                  <h3 className="text-sm font-semibold text-ink">{capability.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    {capability.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
