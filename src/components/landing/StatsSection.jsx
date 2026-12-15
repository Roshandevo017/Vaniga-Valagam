import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";

const WORKSPACE_AREAS = [
  {
    title: "Sales and billing",
    description: "Create POS sales, record payments, and prepare tax invoices.",
  },
  {
    title: "Products and stock",
    description: "Maintain a product catalog and manage inventory by branch.",
  },
  {
    title: "Customers and suppliers",
    description: "Keep customer records alongside supplier and purchase workflows.",
  },
];

export function StatsSection() {
  return (
    <section
      aria-labelledby="stats-heading"
      className="border-y border-border bg-surface-muted py-12 sm:py-14 lg:py-16"
    >
      <Container>
        <div className="grid gap-8 lg:grid-cols-[0.8fr_2fr] lg:items-start lg:gap-12">
          <div>
            <Badge tone="brand">One workspace</Badge>
            <h2
              id="stats-heading"
              className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
            >
              Retail operations, organized by task
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {WORKSPACE_AREAS.map((area) => (
              <article
                key={area.title}
                className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
              >
                <h3 className="text-sm font-semibold text-ink">{area.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {area.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
