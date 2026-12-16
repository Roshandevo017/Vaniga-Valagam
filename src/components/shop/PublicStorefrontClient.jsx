"use client";
import { useEffect, useMemo, useState } from "react";
import {
  useStore,
  Icon,
  Photo,
  categoryItems,
} from "./RetailContext";
import { ProductGrid } from "./RetailProduct";
import { Trust } from "./RetailShell";
import {
  computeFilterFacets,
  countActiveFilters,
  EMPTY_FILTER_STATE,
  filterProducts,
  parseFiltersFromSearchParams,
  serializeFiltersToSearchParams,
  sortProducts,
} from "@/lib/shop/filters";
import { ProductFilterSidebar } from "./ProductFilterSidebar";
import { MobileFilterDrawer } from "./MobileFilterDrawer";
import { SelectedFilterChips } from "./SelectedFilterChips";
import { getThemeLayoutProfile } from "@/lib/business-theme/resolve";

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

function Heading({ title, eyebrow, action }) {
  return (
    <div className="bar">
      <div>
        {eyebrow ? <span className="eyebrow block mb-1">{eyebrow}</span> : null}
        <h2>{title}</h2>
      </div>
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

function Listing({ items, title, list, setList }) {
  const { categories, shop, browse, category, view, query, ratings } = useStore();
  const [filterState, setFilterState] = useState(() => {
    if (typeof window !== "undefined") {
      return parseFiltersFromSearchParams(
        new URLSearchParams(window.location.search),
        category
      );
    }
    return { ...EMPTY_FILTER_STATE, categoryId: category || "" };
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const page = shop.operations.productsPerPage;
  const [limit, setLimit] = useState(page);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.id === filterState.categoryId) || null,
    [categories, filterState.categoryId]
  );

  // Scope items to selected category before computing dynamic category-specific facets
  const categoryScopedItems = useMemo(() => {
    if (!filterState.categoryId) return items;
    return categoryItems(items, categories, filterState.categoryId);
  }, [items, categories, filterState.categoryId]);

  const facets = useMemo(
    () => computeFilterFacets(categoryScopedItems, activeCategoryObj?.name || ""),
    [categoryScopedItems, activeCategoryObj?.name]
  );

  const results = useMemo(() => {
    const filtered = filterProducts(items, filterState, {
      categories,
      ratingsMap: ratings,
      query,
    });
    return sortProducts(filtered, filterState.sort, ratings);
  }, [items, filterState, categories, ratings, query]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nextParams = serializeFiltersToSearchParams(
      filterState,
      window.location.search
    );
    const qs = nextParams.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", nextUrl);
  }, [filterState]);

  const updateFilters = (nextState) => {
    setFilterState(nextState);
    setLimit(page);
  };

  const clearAllFilters = () => {
    setFilterState({ ...EMPTY_FILTER_STATE });
    setLimit(page);
    if (view === "category" || query) {
      browse("all");
    }
  };

  const activeCount = countActiveFilters(filterState);

  return (
    <section className="py-2">
      <div className="bar mb-4">
        <div>
          <h2>{view === "category" ? activeCategoryObj?.name || "All products" : title}</h2>
          {activeCategoryObj?.description ? (
            <p className="mt-0.5 text-xs text-ink-muted">{activeCategoryObj.description}</p>
          ) : null}
        </div>
        <button className="textLink" onClick={() => browse()}>
          Shop home
        </button>
      </div>

      <div className="flex items-start gap-6 lg:gap-8">
        <ProductFilterSidebar
          filterState={filterState}
          onChange={updateFilters}
          onClearAll={clearAllFilters}
          facets={facets}
          categories={categories}
          currency={shop.currency}
        />

        <div className="min-w-0 flex-1">
          <div className="toolbar">
            <span aria-live="polite" className="tabular-nums">
              {results.length} {results.length === 1 ? "result" : "results"}
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink lg:hidden"
              aria-label="Open filters"
              onClick={() => setMobileOpen(true)}
            >
              <Icon name="filter" size={15} />
              <span>Filters</span>
              {activeCount > 0 ? (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-on-primary">
                  {activeCount}
                </span>
              ) : null}
            </button>
            <select
              aria-label="Sort by"
              value={filterState.sort || ""}
              onChange={(e) =>
                updateFilters({ ...filterState, sort: e.target.value })
              }
            >
              <option value="">Sort by</option>
              <option value="popular">Popularity</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="discount">Discount: High to Low</option>
              <option value="rating">Rating</option>
              <option value="new">Newest</option>
            </select>
            <View list={list} setList={setList} />
          </div>

          <SelectedFilterChips
            filterState={filterState}
            categories={categories}
            query={query}
            onClearQuery={() => browse("all")}
            onChange={updateFilters}
            onClearAll={clearAllFilters}
          />

          <ProductGrid items={results.slice(0, limit)} list={list} />

          {!results.length && (
            <div className="blank space-y-3">
              <p>
                {view === "saved"
                  ? "No saved products match this view. Use the heart on a product to save it."
                  : "No products match the selected filters."}
              </p>
              {activeCount > 0 ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center rounded-control border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  Clear All Filters
                </button>
              ) : null}
            </div>
          )}

          {limit < results.length && (
            <button className="action more" onClick={() => setLimit(limit + page)}>
              Load more
            </button>
          )}
        </div>
      </div>

      <MobileFilterDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        filterState={filterState}
        onApply={updateFilters}
        facets={facets}
        categories={categories}
        allProducts={items}
        ratingsMap={ratings}
        query={query}
        currency={shop.currency}
      />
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
  const { shop, products, view, browse, saved, categories, category, query, recentIds } =
    useStore();
  const [list, setList] = useState(shop.design.productCard.layout === "list");
  const sections = shop.design.homepageSections;

  const recentlyViewed = useMemo(() => {
    if (!Array.isArray(recentIds) || !recentIds.length) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return recentIds.map((id) => byId.get(id)).filter(Boolean).slice(0, 8);
  }, [recentIds, products]);

  const recommended = useMemo(() => {
    if (!products.length) return [];
    const seedItems = recentlyViewed.length
      ? recentlyViewed
      : products.filter((p) => saved.has(p.id));
    if (!seedItems.length) return [];
    const seedIds = new Set(seedItems.map((p) => p.id));
    const seedCategories = new Set(seedItems.map((p) => p.categoryId).filter(Boolean));
    const seedBrands = new Set(seedItems.map((p) => p.brand).filter(Boolean));
    return products
      .filter(
        (p) =>
          p.inStock &&
          !seedIds.has(p.id) &&
          (seedCategories.has(p.categoryId) || seedBrands.has(p.brand))
      )
      .slice(0, 8);
  }, [products, recentlyViewed, saved]);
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
  const themeId = shop.design.themeId || "classic";
  const themeProfile = getThemeLayoutProfile(themeId);
  const isEditorialTheme = themeProfile.isEditorial;
  const [title, items] = sectionsById[view] || sectionsById.all;
  function collection(key, { useGrid = false, eyebrow = "" } = {}) {
    const [label, rows] = sectionsById[key];
    if (!rows.length) return null;
    const max = key === "featured" ? sections.featuredProducts.maxItems || 8 : 8;
    const shouldGrid = useGrid || isEditorialTheme;
    return (
      <section data-section-layout={shouldGrid ? "grid" : "rail"}>
        <Heading title={label} eyebrow={eyebrow} action={() => browse(key)} />
        <ProductGrid
          list={list}
          rail={!shouldGrid}
          items={rows.slice(0, list ? Math.min(4, max) : shouldGrid ? Math.min(8, max) : max)}
        />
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
          {collection("deals", { eyebrow: themeId === "vibrant" ? "Limited Offers" : "" })}
          {sections.featuredProducts.enabled &&
            collection("featured", {
              useGrid: themeId === "modern" || themeId === "minimal" || themeId === "boutique",
              eyebrow: isEditorialTheme ? "Curated Edit" : "",
            })}
          {collection("bestsellers", {
            useGrid: themeId === "minimal",
            eyebrow: isEditorialTheme ? "Most Loved" : "",
          })}
          <Banners items={banners("MID_PAGE")} />
          {arrivals.length
            ? collection("new", { eyebrow: isEditorialTheme ? "Just Arrived" : "" })
            : collection("all", { useGrid: isEditorialTheme })}
          {groups.map((c, idx) => {
            const rows = categoryItems(products, categories, c.id);
            return rows.length && (c.isFeatured || rows.length < products.length) ? (
              <section key={c.id}>
                <Heading
                  title={c.name}
                  eyebrow={isEditorialTheme ? "Collection" : ""}
                  action={() => browse("category", c.id)}
                />
                <ProductGrid list={list} rail={!isEditorialTheme || idx % 2 === 1} items={rows.slice(0, 8)} />
              </section>
            ) : null;
          })}
          {!products.length && (
            <p className="blank">No products are published yet.</p>
          )}
          {recentlyViewed.length > 0 && (
            <section>
              <Heading title="Recently Viewed" />
              <ProductGrid list={list} rail items={recentlyViewed} />
            </section>
          )}
          {recommended.length > 0 && (
            <section>
              <Heading title="Recommended for You" action={() => browse("all")} />
              <ProductGrid list={list} rail items={recommended} />
            </section>
          )}
        </>
      )}
      <Trust />
    </div>
  );
}
