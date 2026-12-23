"use client";

import { useMemo, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Store,
} from "lucide-react";
import { buildDirectionsUrl } from "@/lib/shop/location";

function getScrollBehavior() {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth";
}

function scrollPageToTop() {
  if (typeof window === "undefined") return;
  const top = document.getElementById("store-top");
  top?.focus({ preventScroll: true });
  top?.scrollIntoView({ block: "start", behavior: getScrollBehavior() });
  window.scrollTo({ top: 0, behavior: getScrollBehavior() });
}

function SocialIcon({ id }) {
  const props = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  switch (id) {
    case "instagram":
      return <svg {...props}><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" /></svg>;
    case "facebook":
      return <svg {...props}><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>;
    case "youtube":
      return <svg {...props}><rect x="2" y="5" width="20" height="14" rx="4" /><polygon points="10 9 16 12 10 15 10 9" fill="currentColor" /></svg>;
    case "twitter":
      return <svg {...props}><path d="M4 4l16 16M20 4L4 20" /></svg>;
    case "linkedin":
      return <svg {...props}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></svg>;
    default:
      return <MessageCircle size={16} aria-hidden="true" />;
  }
}

const POLICY_SLUG_ORDER = [
  "privacy-policy",
  "terms-and-conditions",
  "return-policy",
  "refund-policy",
  "shipping-policy",
  "faq",
];

function sanitizeExternalUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

function buildWhatsAppUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("https://wa.me/") || trimmed.startsWith("https://api.whatsapp.com/")) {
    return sanitizeExternalUrl(trimmed);
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7) return "";
  return `https://wa.me/${digits}`;
}

function FooterSectionGroup({ id, title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="vv-footer-group" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="vv-footer-accordion-btn"
        aria-expanded={open}
        aria-controls={`footer-sec-${id}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span>{title}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`vv-footer-chevron ${open ? "rotated" : ""}`}
        />
      </button>
      <div
        id={`footer-sec-${id}`}
        className={`vv-footer-group-body ${open ? "is-open" : ""}`}
        aria-hidden={!open}
      >
        <div className="vv-footer-group-inner">{children}</div>
      </div>
    </div>
  );
}

export default function StorefrontFooter({
  shop,
  type = "local",
  base = "",
  home = false,
  hasProducts = false,
  hasFeatured = false,
  hasNewArrivals = false,
  onSelectCategory,
  onFilterCollection,
  onBrowseAll,
}) {
  const [showAllBranches, setShowAllBranches] = useState(false);

  const design = shop?.design || {};
  const footerConfig = design.footer || {};
  const aboutEnabled = design.homepageSections?.aboutStore?.enabled !== false;
  const showFooter = footerConfig.showFooter !== false;
  const showContactInfo = footerConfig.showContactInfo !== false;
  const showOperatingHours = footerConfig.showOperatingHours !== false;

  const contact = shop?.contact || {};
  const branches = useMemo(
    () => (Array.isArray(shop?.branches) ? shop.branches.filter((b) => b && b.isActive !== false) : []),
    [shop?.branches]
  );

  const categories = useMemo(
    () => (Array.isArray(shop?.categories) ? shop.categories.filter((c) => c && c.name) : []),
    [shop?.categories]
  );

  const pages = useMemo(
    () => (Array.isArray(shop?.pages) ? shop.pages.filter((p) => p && p.slug && p.title) : []),
    [shop?.pages]
  );

  const aboutPage = useMemo(
    () => pages.find((p) => p.slug === "about-us") || null,
    [pages]
  );

  const policyPages = useMemo(() => {
    const rest = pages.filter((p) => p.slug !== "about-us");
    return [...rest].sort((a, b) => {
      const idxA = POLICY_SLUG_ORDER.indexOf(a.slug);
      const idxB = POLICY_SLUG_ORDER.indexOf(b.slug);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return (a.sortOrder ?? 99) - (b.sortOrder ?? 99);
    });
  }, [pages]);

  const socialItems = useMemo(() => {
    const raw = shop?.socialLinks && typeof shop.socialLinks === "object" ? shop.socialLinks : {};
    const list = [];
    const ig = sanitizeExternalUrl(raw.instagram);
    if (ig) list.push({ id: "instagram", label: "Instagram", href: ig });
    const fb = sanitizeExternalUrl(raw.facebook);
    if (fb) list.push({ id: "facebook", label: "Facebook", href: fb });
    const yt = sanitizeExternalUrl(raw.youtube);
    if (yt) list.push({ id: "youtube", label: "YouTube", href: yt });
    const tw = sanitizeExternalUrl(raw.twitter || raw.x);
    if (tw) list.push({ id: "twitter", label: "X / Twitter", href: tw });
    const li = sanitizeExternalUrl(raw.linkedin);
    if (li) list.push({ id: "linkedin", label: "LinkedIn", href: li });
    const wa = buildWhatsAppUrl(raw.whatsapp || contact.whatsapp);
    if (wa) list.push({ id: "whatsapp", label: "WhatsApp", href: wa });
    return list;
  }, [shop?.socialLinks, contact.whatsapp]);

  const mainAddress = [contact.address, contact.city, contact.state, contact.postalCode]
    .filter(Boolean)
    .join(", ");
  const mainDirectionsUrl = useMemo(() => {
    const primaryBranch = branches.find((b) => b.isMainBranch) || branches[0];
    if (primaryBranch) return buildDirectionsUrl(primaryBranch);
    if (mainAddress) {
      return `https://www.openstreetmap.org/search?query=${encodeURIComponent(mainAddress)}`;
    }
    return null;
  }, [branches, mainAddress]);

  const whatsappUrl = buildWhatsAppUrl(contact.whatsapp || shop?.socialLinks?.whatsapp);
  const hasAnyContact =
    showContactInfo &&
    Boolean(contact.phone || contact.email || mainAddress || (showOperatingHours && contact.hours) || whatsappUrl);

  const visibleBranches = showAllBranches ? branches : branches.slice(0, 2);
  const currentYear = new Date().getFullYear();

  const summaryText =
    footerConfig.footerText ||
    shop?.tagline ||
    (aboutEnabled ? shop?.description : "") ||
    "";

  if (!showFooter) {
    return (
      <footer id="store-info" className={`vv-footer vv-footer--${type} vv-footer--minimal`}>
        <div className="vv-footer-bottom">
          <p className="vv-footer-copy">
            © {currentYear} {shop?.shopName}. All rights reserved.
          </p>
          <div className="vv-footer-bottom-right">
            <p className="vv-footer-powered">
              Powered by <strong>Vaniga Valagam</strong>
            </p>
            <a href="#store-top" className="vv-footer-top-btn" onClick={(event) => { event.preventDefault(); scrollPageToTop(); }}
              aria-label="Back to top"
            >
              <span>Back to top</span>
              <ArrowUp size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer
      id="store-info"
      className={`vv-footer vv-footer--${type}`}
      aria-label="Storefront footer"
    >
      {type === "care" && (
        <div className="vv-footer-banner vv-footer-banner--care">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>
            Verified healthcare &amp; pharmacy retail. Check branch availability and prescription requirements before visiting.
          </span>
        </div>
      )}

      {(type === "style" || type === "glow" || type === "gold") && (
        <div className="vv-footer-masthead">
          <div className="vv-footer-brand-row">
            {shop?.logoUrl ? (
              <img src={shop.logoUrl} alt="" loading="lazy" decoding="async" className="vv-footer-logo" />
            ) : (
              <span className="vv-footer-monogram" aria-hidden="true">
                {shop?.shopName?.slice(0, 1) || "S"}
              </span>
            )}
            <strong className="vv-footer-brand-name">{shop?.shopName}</strong>
          </div>
          {summaryText && <p className="vv-footer-summary">{summaryText}</p>}
          {socialItems.length > 0 && (
            <div className="vv-footer-socials" aria-label="Social media links">
              {socialItems.map(({ id, label, href }) => (
                <a
                  key={id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="vv-footer-social-btn"
                >
                  <SocialIcon id={id} />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {type === "stride" && (
        <div className="vv-footer-stride-band">
          <strong className="vv-footer-stride-wordmark">{shop?.shopName}</strong>
          {summaryText && <p className="vv-footer-summary">{summaryText}</p>}
        </div>
      )}

      <div className="vv-footer-grid">
        {/* Section A: Business Identity (shown inline in grid for non-masthead layouts) */}
        {!["style", "glow", "gold", "stride"].includes(type) ? (
          <div className="vv-footer-identity">
            <a href={base} className="vv-footer-brand-link">
              {shop?.logoUrl ? (
                <img src={shop.logoUrl} alt="" loading="lazy" decoding="async" className="vv-footer-logo" />
              ) : (
                <span className="vv-footer-monogram" aria-hidden="true">
                  {shop?.shopName?.slice(0, 1) || "S"}
                </span>
              )}
              <strong className="vv-footer-brand-name">{shop?.shopName}</strong>
            </a>
            {summaryText && <p className="vv-footer-summary">{summaryText}</p>}
            {aboutEnabled &&
              shop?.description &&
              summaryText !== shop.description && (
                <p className="vv-footer-about">{shop.description}</p>
              )}
            {socialItems.length > 0 && (
              <div className="vv-footer-socials" aria-label="Social media links">
                {socialItems.map(({ id, label, href }) => (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="vv-footer-social-btn"
                  >
                    <SocialIcon id={id} />
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : type === "stride" && socialItems.length > 0 ? (
          <div className="vv-footer-identity">
            <h3 className="vv-footer-heading-desktop">Connect</h3>
            <div className="vv-footer-socials" aria-label="Social media links">
              {socialItems.map(({ id, label, href }) => (
                <a
                  key={id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="vv-footer-social-btn"
                >
                  <SocialIcon id={id} />
                </a>
              ))}
            </div>
          </div>
        ) : null}

        {/* Section B: Explore */}
        <FooterSectionGroup id="explore" title="Explore" defaultOpen>
          <ul className="vv-footer-links">
            <li>
              <a
                href={base}
                onClick={(e) => {
                  if (home && onBrowseAll) {
                    e.preventDefault();
                    onBrowseAll();
                    scrollPageToTop();
                  }
                }}
              >
                Home
              </a>
            </li>
            {hasProducts && (
              <li>
                <a
                  href={`${base}#list`}
                  onClick={(e) => {
                    if (home && onBrowseAll) {
                      e.preventDefault();
                      onBrowseAll();
                      document.getElementById("list")?.scrollIntoView({ behavior: getScrollBehavior() });
                    }
                  }}
                >
                  Browse Products
                </a>
              </li>
            )}
            {hasNewArrivals && (
              <li>
                <a
                  href={`${base}?sort=new#list`}
                  onClick={(e) => {
                    if (home && onFilterCollection) {
                      e.preventDefault();
                      onFilterCollection("new");
                      document.getElementById("list")?.scrollIntoView({ behavior: getScrollBehavior() });
                    }
                  }}
                >
                  New Arrivals
                </a>
              </li>
            )}
            {hasFeatured && (
              <li>
                <a
                  href={`${base}?edit=featured#list`}
                  onClick={(e) => {
                    if (home && onFilterCollection) {
                      e.preventDefault();
                      onFilterCollection("featured");
                      document.getElementById("list")?.scrollIntoView({ behavior: getScrollBehavior() });
                    }
                  }}
                >
                  Featured Products
                </a>
              </li>
            )}
            {categories.slice(0, type === "market" ? 5 : 3).map((cat) => (
              <li key={cat.id}>
                <a
                  href={`${base}?category=${encodeURIComponent(cat.id)}#list`}
                  onClick={(e) => {
                    if (home && onSelectCategory) {
                      e.preventDefault();
                      onSelectCategory(cat.name);
                      document.getElementById("list")?.scrollIntoView({ behavior: getScrollBehavior() });
                    }
                  }}
                >
                  {cat.name}
                </a>
              </li>
            ))}
            {aboutPage && (
              <li>
                <a href={`${base}/pages/${aboutPage.slug}`}>{aboutPage.title}</a>
              </li>
            )}
            <li>
              <a href={`${base}/contact`}>
                <span>Contact Us</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </FooterSectionGroup>

        {/* Section C: Contact Information */}
        <FooterSectionGroup id="contact" title="Contact" defaultOpen>
          <ul className="vv-footer-contact-list">
            {showContactInfo && contact.phone ? (
              <li>
                <Phone size={14} aria-hidden="true" />
                <a href={`tel:${contact.phone}`}>{contact.phone}</a>
              </li>
            ) : null}
            {showContactInfo && contact.email ? (
              <li>
                <Mail size={14} aria-hidden="true" />
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </li>
            ) : null}
            {whatsappUrl ? (
              <li>
                <MessageCircle size={14} aria-hidden="true" />
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  WhatsApp Support
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            ) : null}
            {mainAddress ? (
              <li>
                <MapPin size={14} aria-hidden="true" />
                <span>
                  {mainAddress}
                  {mainDirectionsUrl && (
                    <>
                      {" · "}
                      <a
                        href={mainDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vv-footer-inline-link"
                      >
                        Directions
                      </a>
                    </>
                  )}
                </span>
              </li>
            ) : null}
            {showOperatingHours && contact.hours ? (
              <li>
                <Clock size={14} aria-hidden="true" />
                <span>{contact.hours}</span>
              </li>
            ) : null}
            <li>
              <ArrowUpRight size={14} aria-hidden="true" />
              <a href={`${base}/contact`}>Contact Support Form</a>
            </li>
          </ul>
        </FooterSectionGroup>

        {/* Section D: Our Store Locations (informational only — never switches branch) */}
        <FooterSectionGroup
          id="locations"
          title={type === "home" || type === "gold" ? "Our Showrooms" : "Our Store Locations"}
          defaultOpen
        >
          {branches.length > 0 ? (
            <div className="vv-footer-branches">
              {visibleBranches.map((branch) => {
                const branchAddr = [branch.addressLine1, branch.city]
                  .filter(Boolean)
                  .join(", ");
                const dirUrl = buildDirectionsUrl(branch);
                return (
                  <div key={branch.id} className="vv-footer-branch-card">
                    <div className="vv-footer-branch-head">
                      <Store size={13} aria-hidden="true" />
                      <strong>{branch.name}</strong>
                      {branch.city && (
                        <span className="vv-footer-branch-city">{branch.city}</span>
                      )}
                    </div>
                    {branchAddr && <p className="vv-footer-branch-addr">{branchAddr}</p>}
                    <div className="vv-footer-branch-meta">
                      {branch.phone && (
                        <a href={`tel:${branch.phone}`}>{branch.phone}</a>
                      )}
                      {showOperatingHours && branch.operatingHours && (
                        <span>{branch.operatingHours}</span>
                      )}
                      {dirUrl && (
                        <a
                          href={dirUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Get directions to ${branch.name}`}
                          className="vv-footer-dir-link"
                        >
                          <span>Get Directions</span>
                          <ArrowUpRight size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
              {branches.length > 2 && (
                <button
                  type="button"
                  className="vv-footer-expand-btn"
                  aria-expanded={showAllBranches}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowAllBranches((v) => !v);
                  }}
                >
                  <span>
                    {showAllBranches
                      ? "Show fewer locations"
                      : `View all ${branches.length} locations`}
                  </span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`vv-footer-chevron ${showAllBranches ? "rotated" : ""}`}
                  />
                </button>
              )}
            </div>
          ) : (
            <p className="vv-footer-summary">
              <a href={`${base}#branch-locator`} className="vv-footer-inline-link">
                View store availability &amp; directions
              </a>
            </p>
          )}
        </FooterSectionGroup>

        {/* Section E: Policies & Information */}
        <FooterSectionGroup id="policies" title="Policies & Information" defaultOpen>
          <ul className="vv-footer-links">
            {(() => {
              const slugs = new Set(policyPages.map((p) => p.slug));
              const standardPolicies = [
                { slug: "privacy-policy", title: "Privacy Policy", fallback: "/privacy-policy" },
                { slug: "terms-and-conditions", title: "Terms & Conditions", fallback: "/terms" },
                { slug: "shipping-policy", title: "Shipping Policy", fallback: `${base}/contact?topic=shipping` },
                { slug: "return-policy", title: "Return Policy", fallback: `${base}/contact?topic=returns` },
              ];
              return (
                <>
                  {policyPages.map((page) => (
                    <li key={page.id || page.slug}>
                      <a href={`${base}/pages/${page.slug}`}>{page.title}</a>
                    </li>
                  ))}
                  {standardPolicies
                    .filter((sp) => !slugs.has(sp.slug))
                    .map((sp) => (
                      <li key={sp.slug}>
                        <a href={sp.fallback}>{sp.title}</a>
                      </li>
                    ))}
                </>
              );
            })()}
          </ul>
        </FooterSectionGroup>
      </div>

      {/* Section G: Copyright & Platform Branding */}
      <div className="vv-footer-bottom">
        <p className="vv-footer-copy">
          © {currentYear} {shop?.shopName}. All rights reserved.
        </p>
        <div className="vv-footer-bottom-right">
          <p className="vv-footer-powered">
            Powered by <strong>Vaniga Valagam</strong>
          </p>
          <a href="#store-top" className="vv-footer-top-btn" onClick={(event) => { event.preventDefault(); scrollPageToTop(); }}
            aria-label="Back to top"
          >
            <span>Back to top</span>
            <ArrowUp size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
