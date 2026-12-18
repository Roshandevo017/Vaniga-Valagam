import { motion } from "framer-motion";
import { ArrowUpRight, Plus, Search } from "lucide-react";

export const designs = {
  mobile_electronics: ["tech", "Device spotlight", "Explore devices", "Compare specs", "Store finder"],
  pharmacy_medical: ["care", "Health directory", "Browse health essentials", "Product information", "Pharmacies"],
  grocery_supermarket: ["market", "In the pantry", "Explore the aisles", "Pack details", "Markets"],
  fashion_clothing: ["style", "The collection", "The wardrobe", "Fabric & fit", "Boutiques"],
  footwear: ["stride", "In focus", "Find your pair", "Fit & construction", "Stockists"],
  beauty_cosmetics: ["glow", "Beauty edit", "Build your routine", "Formula & finish", "Beauty counters"],
  furniture_appliances: ["home", "At home", "Explore by room", "Materials & dimensions", "Showrooms"],
  hardware_electricals: ["tools", "Product index", "Parts & equipment", "Technical data", "Stock locations"],
  jewellery: ["gold", "Selected pieces", "The collection", "Craft & composition", "Showrooms"],
  general_retail: ["local", "Store highlights", "Browse the shelves", "Product details", "Stores"],
};

export function Header({ type, brand, search, actions, locate, headerConfig }) {
  const showSearch = headerConfig?.showSearch !== false;
  const headerStyle = headerConfig?.style || "standard";
  const items = {
    tech: [brand, showSearch ? search : null, locate, actions],
    care: [brand, locate, actions, showSearch ? search : null],
    market: [brand, actions, showSearch ? search : null, locate],
    style: [showSearch ? search : null, brand, actions, locate],
    stride: [brand, locate, showSearch ? search : null, actions],
    glow: [brand, showSearch ? search : null, actions, locate],
    home: [brand, locate, actions, showSearch ? search : null],
    tools: [brand, showSearch ? search : null, actions, locate],
    gold: [locate, brand, actions, showSearch ? search : null],
    local: [brand, showSearch ? search : null, locate, actions],
  };

  const slotList = (items[type] || items.local).filter(Boolean);
  return (
    <header data-header-style={headerStyle}>
      {slotList.map((item, i) => (
        <div
          key={i}
          className={
            item === search
              ? "query"
              : item === brand
                ? "brand"
                : item === actions
                  ? "actions"
                  : "geo"
          }
        >
          {item}
        </div>
      ))}
    </header>
  );
}

export function Spotlight({ type, items, design, photo, money, link, choose, brands, shop }) {
  const p = items[0];
  if (!p) return null;

  const heroCfg = shop?.design?.homepageSections?.heroBanner || {};
  const customHeadline = heroCfg.title?.trim() || "";
  const customSubtitle = heroCfg.subtitle?.trim() || "";
  const customCta = heroCfg.ctaLabel?.trim() || "View details";

  const heading = (
    <div className="story">
      <small>{design[1]}</small>
      <h1>{customHeadline || p.name}</h1>
      <p>
        {customSubtitle ||
          [p.brand, p.category, money(p.sellingPrice)].filter(Boolean).join("  ·  ")}
      </p>
      <a className="cta" href={customHeadline ? "#list" : link(p)}>
        {customHeadline ? customCta : "View details"} <ArrowUpRight size={17} />
      </a>
    </div>
  );

  const image = (i = 0) => (
    <a className="visual" href={link(items[i])} aria-label={items[i].name}>
      {photo(items[i], true)}
    </a>
  );
  const strip = (
    <div className="strip">
      {brands.map((b) => (
        <button key={b} onClick={() => choose("brand", b)}>
          {b}
        </button>
      ))}
    </div>
  );
  const more = items.slice(1, 4).map((item) => (
    <a className="mini" key={item.id} href={link(item)}>
      {photo(item)}
      <span>
        {item.name}
        <b>{money(item.sellingPrice)}</b>
      </span>
    </a>
  ));

  let content;
  switch (type) {
    case "tech":
      content = (
        <>
          <div className="hero">
            <div className="orbit" />
            {heading}
            {image()}
          </div>
          {strip}
        </>
      );
      break;
    case "care":
      content = (
        <>
          <section className="directory">
            <Plus size={44} />
            <div>
              <h1>{customHeadline || "Find a health product"}</h1>
              <p>
                {customSubtitle ||
                  "Check the pack, prescription requirements and local availability."}
              </p>
            </div>
            <a href="#list">
              <Search /> {customCta !== "View details" ? customCta : "Browse"}
            </a>
          </section>
          <div className="shelf">
            {[p, ...items.slice(1, 3)].map((x) => (
              <a className="mini" key={x.id} href={link(x)}>
                {photo(x)}
                {x.name}
              </a>
            ))}
          </div>
        </>
      );
      break;
    case "market":
      content = (
        <div className="marketboard">
          <div className="hero">
            {heading}
            {image()}
          </div>
          <aside>{more}</aside>
        </div>
      );
      break;
    case "style":
      content = (
        <section className="hero">
          {image()}
          {heading}
          {items[1] && image(1)}
        </section>
      );
      break;
    case "stride":
      content = (
        <>
          <div className="hero">
            <strong aria-hidden="true">MOVE</strong>
            {image()}
            {heading}
          </div>
          {strip}
        </>
      );
      break;
    case "glow":
      content = (
        <div className="hero">
          {heading}
          <div className="arches">
            {image()}
            {items[1] && image(1)}
          </div>
        </div>
      );
      break;
    case "home":
      content = (
        <>
          <div className="hero">
            {image()}
            {heading}
          </div>
          <div className="shelf">{more}</div>
        </>
      );
      break;
    case "tools":
      content = (
        <>
          <div className="directory">
            <h1>{customHeadline || "Equipment directory"}</h1>
            <p>
              {customSubtitle ||
                shop.tagline ||
                "Filter by specification and check local stock."}
            </p>
          </div>
          {strip}
        </>
      );
      break;
    case "gold":
      content = (
        <div className="hero">
          {items[1] && image(1)}
          {heading}
          {image()}
        </div>
      );
      break;
    default:
      content = (
        <div className="tiles">
          <div className="hero">
            {heading}
            {image()}
          </div>
          {more.slice(0, 2)}
        </div>
      );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
    >
      {content}
    </motion.div>
  );
}
