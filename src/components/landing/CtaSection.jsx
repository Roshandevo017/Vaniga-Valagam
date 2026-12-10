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
          className="bg-canva-gradient relative overflow-hidden rounded-[var(--radius-xl)] px-6 py-14 text-center shadow-[var(--shadow-elevated)] sm:px-12 sm:py-16 lg:px-16 lg:py-20"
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
              className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]"
            >
              Ready to Manage Your Business Smarter?
            </h2>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              Bring your business operations together with Vaniga Valagam.
            </p>

            <div className="mt-8 flex w-full flex-col justify-center gap-3.5 sm:w-auto sm:flex-row">
              <Button
                href="/register"
                variant="secondary"
                size="lg"
                className="bg-white text-ink hover:bg-white/90"
              >
                Get Started
              </Button>
              <Button
                href="#faq"
                variant="outline"
                size="lg"
                className="border-white/40 bg-white/10 text-white hover:border-white hover:bg-white/20"
              >
                Contact Us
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
