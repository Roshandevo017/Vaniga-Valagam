import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const WORKFLOWS = [
  {
    number: "01",
    title: "Process a sale",
    description:
      "Add products to a POS order, apply supported discounts and taxes, record payment, and prepare an invoice.",
  },
  {
    number: "02",
    title: "Manage branch stock",
    description:
      "Review stock by branch, record adjustments, and create inter-branch transfers.",
  },
  {
    number: "03",
    title: "Maintain customer records",
    description:
      "Manage customer profiles, segments, loyalty points, and interaction history in CRM.",
  },
];

export function TestimonialsSection() {
  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="scroll-mt-16 border-t border-border bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="testimonials-heading"
          eyebrow="Everyday workflows"
          title="A clear path through daily retail work"
          description="Vaniga Valagam brings sales, stock, and customer records into one business workspace."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {WORKFLOWS.map((workflow) => (
            <article
              key={workflow.number}
              className="rounded-2xl border border-border bg-surface-muted p-5 sm:p-6"
            >
              <Badge tone="neutral">{workflow.number}</Badge>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">
                {workflow.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {workflow.description}
              </p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
