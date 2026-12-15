"use client";
import { useState } from "react";
import {
  useStore,
  Icon,
  Photo,
  Drawer,
  contains,
  categoryItems,
} from "./RetailContext";
import { ProductGrid } from "./RetailProduct";
import { Trust } from "./RetailShell";

function Banners({ items, hero = false }) {
  const [index, setIndex] = useState(0);
  const { shop } = useStore();
  if (!items.length) return null;
  const b = items[index] || items[0];
  function move(step) {
    setIndex((index + step + items.length) % items.length);
  }
  let destination = b.destinationUrl;
  if (shop.branch && destination?.startsWith("/shop/" + shop.slug + "/")) {
    const target = new URL(destination, "https://store.invalid");
    target.searchParams.set("branch", shop.branch);
    destination = target.pathname + target.search + target.hash;
  }
  const Tag = destination ? "a" : "div";
  const isValidImageUrl = (u) => Boolean(u) && !u.includes("google.com/imgres");
  const desktopImg = isValidImageUrl(b.desktopImageUrl) ? b.desktopImageUrl : "";
  const mobileImg = isValidImageUrl(b.mobileImageUrl) ? b.mobileImageUrl : "";
  return (
    <section
      aria-label="Store promotions"
      className={"promo " + (hero ? "hero" : "")}
    >
      <Tag key={b.id} href={destination || undefined} className="slide">
        {(desktopImg || mobileImg) && (
          <picture>
            {mobileImg && (
              <source media="(max-width:640px)" srcSet={mobileImg} />
            )}
            <img
              src={desktopImg || mobileImg}
              alt={b.title || "Store banner"}
              loading={hero ? "eager" : "lazy"}
            />
          </picture>
        )}
        {(b.title || b.subtitle || b.description || b.ctaText) && (
          <div className="copy">
            {b.title && <h2>{b.title}</h2>}
            {b.subtitle && <strong>{b.subtitle}</strong>}
            {b.description && <p>{b.description}</p>}
            {b.ctaText && b.destinationUrl && <span>{b.ctaText} →</span>}
          </div>
        )}
      </Tag>
      {items.length > 1 && (
        <div className="controls">
          <button aria-label="Previous banner" onClick={() => move(-1)}>
            <Icon name="left" />
          </button>
          {items.map((item, i) => (
            <button
              key={item.id}
              aria-label={"Banner " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              <i />
            </button>
          ))}
          <button aria-label="Next banner" onClick={() => move(1)}>
            <Icon name="right" />
          </button>
        </div>
      )}
    </section>
  );
}

function Heading({ title, action }) {
  return (
    <div className="bar">
      <h2>{title}</h2>
      {action && (
        <button className="textLink" onClick={action}>
          View All →
        </button>
      )}
    </div>
  );
}

function Categories({ all = false }) {
  const { shop, categories, browse } = useStore();
  if (
    !categories.length ||
    !shop.design.homepageSections.featuredCategories.enabled
  )
    return null;
  const sorted = [...categories].sort(
    (a, b) =>
      Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder,
  );
  return (
    <section>
      <Heading
        title={
          all
            ? "All Categories"
            : shop.design.homepageSections.featuredCategories.title ||
              "Shop by Category"
        }
        action={!all ? () => browse("categories") : null}
      />
      <div className={all ? "categoryGrid expanded" : "categoryGrid"}>
        {sorted.slice(0, all ? undefined : 8).map((c) => (
          <button key={c.id} onClick={() => browse("category", c.id)}>
            <span>
              <Photo src={c.imageUrl} icon="grid" alt="" />
            </span>
            {c.parentName && <small>{c.parentName}</small>}
            {c.name}
            {all && c.description && (
              <small className="line-clamp-2 opacity-75">{c.description}</small>
            )}
            {all && typeof c.publishedProductCount === "number" && (
              <small>
                {c.publishedProductCount}{" "}
                {c.publishedProductCount === 1 ? "product" : "products"}
              </small>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

const newest = (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
const empty = { brand: "", min: "", max: "", stock: false, group: "", rating: "" };
function Listing({ items, title, list, setList }) {
  const { categories, shop, browse, category, view, query, ratings } = useStore();
  const [filters, set] = useState({ ...empty, group: category });
  const [sort, order] = useState("");
  const [open, show] = useState(false);
  const page = shop.operations.productsPerPage;
  const [limit, more] = useState(page);
  const brands = [...new Set(items.map((p) => p.brand).filter(Boolean))].sort();
  const scoped = filters.group
    ? categoryItems(items, categories, filters.group)
    : items;
  const results = scoped.filter(
    (p) =>
      (!filters.brand || p.brand === filters.brand) &&
      (!filters.stock || p.inStock) &&
      (!filters.min || p.sellingPrice >= Number(filters.min)) &&
      (!filters.max || p.sellingPrice <= Number(filters.max)) &&
      (!filters.rating ||
        ((ratings?.[p.id]?.count
          ? ratings[p.id].sum / ratings[p.id].count
          : 0) >= Number(filters.rating))) &&
      contains(p, query),
  );
  if (sort)
    results.sort(
      sort === "new"
        ? newest
        : sort === "popular"
          ? (a, b) =>
              Number(b.isBestseller) - Number(a.isBestseller) ||
              (ratings?.[b.id]?.count || 0) - (ratings?.[a.id]?.count || 0) ||
              (ratings?.[b.id]?.count
                ? ratings[b.id].sum / ratings[b.id].count
                : 0) -
                (ratings?.[a.id]?.count
                  ? ratings[a.id].sum / ratings[a.id].count
                  : 0)
          : (a, b) =>
              (a.sellingPrice - b.sellingPrice) * (sort === "low" ? 1 : -1),
    );
  function update(key, value) {
    set({ ...filters, [key]: value });
    more(page);
  }
  const controls = (
    <div className="filters">
      {!!categories.length && (
        <label>
          Category
          <select
            value={filters.group}
            onChange={(e) => update("group", e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.parentName ? c.parentName + " / " : ""}
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!!brands.length && (
        <label>
          Brand
          <select
            value={filters.brand}
            onChange={(e) => update("brand", e.target.value)}
          >
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
      )}
      <fieldset>
        <legend>Price ({shop.currency})</legend>
        <div className="flex gap-2">
          {["min", "max"].map((k) => (
            <input
              key={k}
              type="number"
              min="0"
              placeholder={k}
              aria-label={k + " price"}
              value={filters[k]}
              onChange={(e) => update(k, e.target.value)}
            />
          ))}
        </div>
      </fieldset>
      <label>
        Minimum Rating
        <select
          value={filters.rating}
          onChange={(e) => update("rating", e.target.value)}
        >
          <option value="">All ratings</option>
          <option value="4">4★ &amp; up</option>
          <option value="3">3★ &amp; up</option>
          <option value="2">2★ &amp; up</option>
          <option value="1">1★ &amp; up</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={filters.stock}
          onChange={(e) => update("stock", e.target.checked)}
        />
        Available only
      </label>
    </div>
  );
  const group = categories.find((c) => c.id === filters.group);
  return (
    <section>
      <div className="bar">
        <h2>{view === "category" ? group?.name || "All products" : title}</h2>
        <button className="textLink" onClick={() => browse()}>
          Shop home
        </button>
      </div>
      <div className="listing">
        <aside>
          <strong>Filters</strong>
          {controls}
        </aside>
        <div className="min-w-0">
          <div className="toolbar">
            <span aria-live="polite">{results.length} results</span>
            <button
              className="mobile icon"
              aria-label="Filters"
              onClick={() => show(true)}
            >
              <Icon name="filter" />
            </button>
            <select
              aria-label="Sort by"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option value="">Sort by</option>
              <option value="popular">Popularity</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="new">Newest</option>
            </select>
            <View list={list} setList={setList} />
          </div>
          <div className="chips">
            {query && <button onClick={() => browse("all")}>{query} ×</button>}
            {Object.entries(filters)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <button key={k} onClick={() => update(k, empty[k])}>
                  {k === "stock"
                    ? "Available"
                    : k === "group"
                      ? group?.name
                      : k === "rating"
                        ? v + "★ & up"
                        : k + " " + v}{" "}
                  ×
                </button>
              ))}
            <button
              onClick={() => {
                set(empty);
                order("");
                browse("all");
              }}
            >
              Clear All Filters
            </button>
          </div>
          <ProductGrid items={results.slice(0, limit)} list={list} />
          {!results.length && (
            <p className="blank">
              {view === "saved"
                ? "No saved products match this view. Use the heart on a product to save it."
                : "No products match. Try clearing the filters."}
            </p>
          )}
          {limit < results.length && (
            <button className="action more" onClick={() => more(limit + page)}>
              Load more
            </button>
          )}
        </div>
      </div>
      {open && (
        <Drawer title="Filters" close={() => show(false)}>
          {controls}
          <button className="action" onClick={() => show(false)}>
            Show {results.length} results
          </button>
        </Drawer>
      )}
    </section>
  );
}

function View({ list, setList }) {
  return (
    <div className="switch">
      {["grid", "list"].map((v) => (
        <button
          key={v}
          aria-label={v + " view"}
          aria-pressed={list === (v === "list")}
          onClick={() => setList(v === "list")}
        >
          <Icon name={v} size={17} />
        </button>
      ))}
    </div>
  );
}

export default function PublicStorefrontClient() {
  const { shop, products, view, browse, saved, categories, category, query } =
    useStore();
  const [list, setList] = useState(shop.design.productCard.layout === "list");
  const sections = shop.design.homepageSections;
  const banners = (placement) =>
    shop.banners.filter((b) => b.placement === placement);
  const hero = banners("HERO_CAROUSEL");
  const config = sections.heroBanner;
  if (!hero.length && shop.bannerUrl)
    hero.push({
      id: "cover",
      desktopImageUrl: shop.bannerUrl,
      title: config.title,
      subtitle: config.subtitle,
    });
  const deals = products.filter((p) => p.baseSellingPrice > p.sellingPrice);
  const featured = products.filter((p) => p.isFeatured);
  const bestsellers = products.filter((p) => p.isBestseller);
  const arrivals = products.filter((p) => p.createdAt).sort(newest);
  const sectionsById = {
    deals: ["Today's Deals", deals],
    featured: [
      sections.featuredProducts.title || "Featured Products",
      featured,
    ],
    bestsellers: ["Best-Selling Products", bestsellers],
    new: ["New Arrivals", arrivals],
    saved: ["Wishlist", products.filter((p) => saved.has(p.id))],
    all: [query ? "Search results" : "All products", products],
  };
  const [title, items] = sectionsById[view] || sectionsById.all;
  function collection(key) {
    const [label, rows] = sectionsById[key];
    if (!rows.length) return null;
    const max = key === "featured" ? sections.featuredProducts.maxItems || 8 : 8;
    return (
      <section>
        <Heading title={label} action={() => browse(key)} />
        <ProductGrid list={list} rail items={rows.slice(0, list ? Math.min(4,max) : max)} />
      </section>
    );
  }
  const groups = categories
    .filter((c) => c.isFeatured || (!c.parentCategoryId && c.publishedProductCount > 0))
    .sort((a,b) => Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder)
    .slice(0, 4);
  return (
    <div className="wrap storefront">
      <h1 className="sr-only">{shop.shopName}</h1>
      {view === "categories" ? (
        <>
          <button className="textLink" onClick={() => browse()}>
            ← Shop home
          </button>
          <Categories all />
        </>
      ) : view ? (
        <>
          {category && <Banners items={banners("CATEGORY_HEADER")} />}
          <Listing
            key={view + category}
            items={items}
            title={title}
            list={list}
            setList={setList}
          />
        </>
      ) : (
        <>
          <Banners items={banners("TOP_STRIP")} />
          {config.enabled && <Banners items={hero} hero />}
          <Banners items={banners("CATEGORY_HEADER")} />
          <Categories />
          {!!products.length && (
            <div className="bar shopBar">
              <button className="textLink" onClick={() => browse("all")}>
                Shop all {products.length} products →
              </button>
              <View list={list} setList={setList} />
            </div>
          )}
          {collection("deals")}
          {sections.featuredProducts.enabled && collection("featured")}
          {collection("bestsellers")}
          <Banners items={banners("MID_PAGE")} />
          {arrivals.length ? collection("new") : collection("all")}
          {groups.map((c) => {
            const rows = categoryItems(products, categories, c.id);
            return rows.length && (c.isFeatured || rows.length < products.length) ? (
              <section key={c.id}>
                <Heading
                  title={c.name}
                  action={() => browse("category", c.id)}
                />
                <ProductGrid list={list} rail items={rows.slice(0, 8)} />
              </section>
            ) : null;
          })}
          {!products.length && (
            <p className="blank">No products are published yet.</p>
          )}
        </>
      )}
      <Trust />
    </div>
  );
}
