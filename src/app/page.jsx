import Link from "next/link";
import { PRICING_TIERS } from "@/data/landing";
import { Demo } from "@/components/storefront/Demo";
import { Motion } from "@/components/storefront/Motion";
import { Introduction, LandingFooter, Navigation, PricingAndFaq } from "@/components/storefront/Navigation";
import { RetailCarousel } from "@/components/storefront/RetailCarousel";
import { Trail } from "@/components/storefront/Trail";
import { Workflow } from "@/components/storefront/Workflow";
import s from "@/components/storefront/landing.module.css";

export const metadata = {
  title: "Vaniga Valagam | Unified Retail & CRM Management Platform",
  description: "Manage billing, customer records, branch stock, purchases and your online shop in Vaniga Valagam.",
};

const modules = ["Branches", "POS billing", "GST invoices", "Products", "Inventory", "Customers & CRM", "Offers & loyalty", "Purchases", "Suppliers", "Employees", "Expenses", "Reports", "Online shop"];
const activity = ["New order", "Stock check", "Invoice due", "Receive goods", "Add supplier", "Return", "New customer", "Transfer stock", "Update price", "Payment", "Branch sales", "Reorder"];
const events = ["Invoice issued", "Stock transferred", "Payment recorded", "Purchase received", "New customer", "Product added", "Order placed", "Sale returned", "Supplier added", "Stock adjusted", "Expense recorded", "Shop order"];
const steps = [
  ["Check branch stock", "Find the blue backpack in your catalogue and check how many are available at this branch.", "Blue backpack", "Main branch", "In stock"],
  ["Build the bill", "Find the customer in CRM, add the item at the counter and check the price and tax.", "Customer selected", "Backpack × 1", "Review GST"],
  ["Record payment", "Choose the payment method, complete the sale and give the customer their invoice.", "Payment by UPI", "Payment recorded", "GST invoice ready"],
  ["Plan the next order", "Compare the remaining stock with the branch’s reorder level. If stock is low, create a purchase order for your supplier.", "Branch sales", "Stock on hand", "Create purchase order"],
];

function Track({ items, seconds }) {
  return (
    <div className={s.track} style={{ animationDuration: seconds + "s" }}>
      {[0, 1].map(copy => <div key={copy} aria-hidden={copy === 1}>
        {items.map(label => <b key={label}>{label}</b>)}
      </div>)}
    </div>
  );
}

function Platform() {
  return (
    <>
      <section className={s.brands} aria-label="Available modules">
        <div className={s.wrap}><p>Inside Vaniga Valagam</p>
          <div className={s.rail}><Track items={modules} seconds={32} /></div>
        </div>
      </section>
      <section className={s.dark} id="features">
        <div className={s.wrap + " " + s.split}>
          <h2>Manage your business<br /><em>across branches.</em></h2>
          <p>Set up branches, assign employee roles and choose which locations each person can access. Review sales, expenses and stock by branch.</p>
          <div className={s.noise} aria-hidden="true">
            {activity.map((label, i) => <span key={label} style={{
              animationDelay: -i * .7 + "s",
            }}>{label}</span>)}
          </div>
        </div>
      </section>
      <section className={s.wrap + " " + s.block} id="solutions">
        <h2>From the counter to the stockroom</h2>
        <div className={s.products} id="modules">
          <article>
            <div className={s.diagram}><span>Find customer</span><span>Scan items</span><span>Issue invoice</span></div>
            <h3>Billing & customer records</h3>
            <p>Check purchase history, apply eligible offers and record payments at the counter. Issue GST invoices and track customer loyalty points.</p>
            <a href="#how-it-works">Follow a sale ↗</a>
          </article>
          <article className={s.decision}>
            <div className={s.diagram}><span>Choose supplier</span><span>Receive purchase</span><span>Update branch stock</span></div>
            <h3>Inventory & purchases</h3>
            <p>Track stock by branch, transfer items between locations and manage supplier orders and receipts.</p>
            <a href="#step-4">Plan a reorder ↗</a>
          </article>
        </div>
      </section>
    </>
  );
}

function Process() {
  return (
    <>
      <section id="how-it-works" className={s.wrap + " " + s.process}>
        <div className={s.sticky}>
          <h2>From shelf<br />to sale</h2>
          <p>See how a team sells a backpack and decides when to order more.</p>
          <div className={s.progress}>
            {steps.map(([title], i) => <a key={title} data-marker href={"#step-" + (i + 1)} aria-label={title}>0{i + 1}</a>)}
          </div>
        </div>
        <div id="workflow" className={s.steps}>
          {steps.map(([title, copy, ...labels], i) => (
            <article key={title} id={"step-" + (i + 1)} data-step>
              <div className={s.sample}>
                {labels.map((label, j) => <span key={label} style={{ transitionDelay: j * .13 + "s" }}>{label}</span>)}
              </div>
              <h3>{title}</h3><p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={s.signals} data-signals id="benefits">
        <div className={s.pin}>
          <div className={s.stream} aria-hidden="true">
            {Array.from({ length: 21 }, (_, i) => {
              const start = i % events.length;
              return <Track key={i} items={events.slice(start).concat(events.slice(0, start))} seconds={40 + (i % 6) * 4} />;
            })}
          </div>
          <h2>Compare sales<br />across branches.</h2>
        </div>
      </section>
    </>
  );
}

// Match the plan choices supported by public registration.
const planHighlights = {
  free: ["Product catalogue and POS billing", "Customer directory", "Tax invoices", "Daily sales summary"],
  basic: ["Customer profiles and purchase history", "Branch inventory and stock movements", "Suppliers and purchase orders", "Branch sales and inventory reports", "Online storefront"],
  premium: ["Everything in Basic", "Stock transfers between branches", "Low-stock indicators", "Customer segments", "Reports across branches"],
};
const publicPlans = PRICING_TIERS.filter(plan => Object.hasOwn(planHighlights, plan.id))
  .map(plan => ({ ...plan, features: planHighlights[plan.id] }));

function AccountInfo() {
  return (
    <>
      <section className={s.dark} id="shop">
        <div className={s.wrap + " " + s.split}>
          <h2>Sell in store<br /><em>and online.</em></h2>
          <p>With a plan that includes the online shop, publish products from your catalogue so customers can browse and place orders. Track each order from confirmation to delivery.</p>
          <div className={s.badges}>Confirm orders　 /　 Pack items　 /　 Update delivery status</div>
        </div>
      </section>
      <PricingAndFaq publicPlans={publicPlans} />
    </>
  );
}

export default function HomePage() {
  return (
    <Motion>
      <Navigation />
      <main>
        <section className={s.wrap + " " + s.hero} aria-label="Retail sales walkthrough">
          <Introduction />
          <Workflow />
        </section>
        <Platform />
        <Process />
        <RetailCarousel />
        <AccountInfo />
        <Trail>
          <h2>Set up your<br />retail workspace.</h2>
          <div className={s.actions}><Demo /><Link href="/register">Get Started ↗</Link></div>
        </Trail>
      </main>
      <LandingFooter year={new Date().getFullYear()} />
    </Motion>
  );
}
