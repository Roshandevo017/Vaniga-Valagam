"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export function CtaSection() {
  return (
    <section
      id="cta"
      aria-labelledby="cta-heading"
      className="scroll-mt-16 border-t border-border bg-surface py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-2xl bg-brand-600 px-6 py-12 text-center shadow-[var(--shadow-card)] sm:px-12 sm:py-14 lg:px-16 lg:py-16"
        >
          {/* Decorative Soft Shapes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-16 h-56 w-56 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-white/15 blur-2xl"
          />

          <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center">
            <span className="inline-flex items-center rounded-full bg-white/20 px-4 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-xs">
              Unified Retail &amp; CRM Studio
            </span>

            <h2
              id="cta-heading"
              className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]"
            >
              Bring your retail workflows into one workspace.
            </h2>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              Bring your business operations together with Vaniga Valagam.
            </p>

            <div className="mt-8 flex w-full flex-col justify-center gap-3.5 sm:w-auto sm:flex-row">
              <Button
                href="/register"
                variant="secondary"
                size="lg"
                className="bg-surface text-ink hover:bg-surface/90 dark:bg-ink dark:text-surface dark:hover:bg-ink/90"
              >
                Get Started
              </Button>
              <Button
                href="#faq"
                variant="outline"
                size="lg"
                className="border-white/20 bg-white/5 text-white hover:border-white/30 hover:bg-white/10 dark:border-brand-500/30 dark:bg-brand-500/5 dark:text-brand-50 dark:hover:border-brand-500 dark:hover:bg-brand-500/10"
              >
                View FAQ
              </Button>
            </div>

            <p className="mt-8 text-xs font-semibold tracking-wide text-white/80">
              Sales &amp; POS &middot; Branch Inventory &middot; Customer CRM &middot;
              Suppliers &amp; POs &middot; Reports
            </p>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
