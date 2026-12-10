import { CORE_MODULES } from "@/data/landing";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const ICON_PATHS = {
  crm: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  inventory: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  pos: "M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z",
  procurement: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
  roles: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  analytics: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
};

function ModuleIcon({ icon }) {
  return (
    <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] bg-brand-50 text-brand-600">
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d={ICON_PATHS[icon]} />
      </svg>
    </span>
  );
}

export function ModulesSection() {
  return (
    <section id="modules" className="py-16 sm:py-20 lg:py-24">
      <Container>
        <SectionHeading
          eyebrow="Core Platform Modules"
          title="Everything your retail & CRM teams need"
          description="Designed from the ground up for single-store retailers and multi-branch enterprises operating on one unified workspace."
        />

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_MODULES.map((mod) => (
            <Card key={mod.id} interactive className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <ModuleIcon icon={mod.icon} />
                  <span className="text-xs font-semibold tracking-wide text-ink-subtle uppercase">
                    {mod.category}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-ink">{mod.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {mod.description}
                </p>
              </div>

              <ul className="mt-5 space-y-2 border-t border-border pt-4">
                {mod.highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
