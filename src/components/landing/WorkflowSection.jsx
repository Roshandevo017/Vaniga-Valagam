import { WORKFLOW_STEPS } from "@/data/landing";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function WorkflowSection() {
  return (
    <section
      id="workflow"
      className="border-y border-border bg-surface-muted py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          eyebrow="Operational Architecture"
          title="Built for strict multi-tenant and branch isolation"
          description="Share your product catalog and customer CRM across your business while keeping stock, POS sales, and expenses partitioned by branch."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-[var(--shadow-card)]"
            >
              <span className="font-mono text-sm font-bold text-brand-600">
                STEP {item.step}
              </span>
              <h3 className="mt-3 text-lg font-bold text-ink">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
