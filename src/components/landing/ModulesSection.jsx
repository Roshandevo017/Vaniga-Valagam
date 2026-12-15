import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

const MODULES = [
  {
    id: "pos",
    title: "POS and sales",
    description: "Create sales, record payments, and generate tax invoices.",
    points: ["Product search", "Tax calculation", "Payment records"],
    icon: "M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z",
  },
  {
    id: "inventory",
    title: "Products and inventory",
    description: "Manage catalog details and branch stock in one workspace.",
    points: ["Categories and SKUs", "Stock adjustments", "Branch transfers"],
    icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  },
  {
    id: "crm",
    title: "Customer CRM",
    description: "Maintain customer profiles and relationship records.",
    points: ["Customer profiles", "Segments and loyalty", "Interaction history"],
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  },
  {
    id: "purchases",
    title: "Suppliers and purchases",
    description: "Keep supplier details with purchase orders and receiving.",
    points: ["Supplier records", "Purchase orders", "Goods received"],
    icon: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
  },
  {
    id: "team",
    title: "Branches and employees",
    description: "Manage business locations and staff access.",
    points: ["Branch details", "Employee profiles", "Role-based access"],
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001 1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    id: "reports",
    title: "Expenses and reports",
    description: "Record business expenses and review operational reports.",
    points: ["Expense records", "Sales reports", "Inventory reports"],
    icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  },
];

function ModuleIcon({ icon }) {
  return (
    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
      </svg>
    </span>
  );
}

export function ModulesSection() {
  return (
    <section id="modules" className="border-t border-border bg-surface-muted py-16 sm:py-20 lg:py-24">
      <Container>
        <SectionHeading
          eyebrow="Workspace modules"
          title="Retail tools, organized by workflow"
          description="Explore the product areas available in Vaniga Valagam."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((module) => (
            <Card key={module.id} className="h-full bg-surface">
              <div className="flex items-center gap-3">
                <ModuleIcon icon={module.icon} />
                <h3 className="text-base font-semibold text-ink">{module.title}</h3>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                {module.description}
              </p>
              <ul className="mt-4 space-y-2 border-t border-border pt-4">
                {module.points.map((point) => (
                  <li key={point} className="flex items-center gap-2 text-xs text-ink-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                    {point}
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
