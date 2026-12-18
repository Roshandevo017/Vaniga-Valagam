"use client";
import { useEffect, useMemo, useState } from "react";
import BannerCarousel from "./discovery/BannerCarousel";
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
import { resolveCanonicalThemeId } from "@/lib/business-theme/config";
import { getThemeLayoutProfile } from "@/lib/business-theme/resolve";
import { getStoreTypeTemplate } from "@/lib/shop/store-types";
import { BranchAvailabilitySection } from "./BranchAvailabilitySection";

function Banners({ items, hero = false }) {
  const { shop, url, money } = useStore();
  if (!Array.isArray(items) || !items.length) return null;

  const normalized = items.map((b) => {
    let destinationUrl = b.destinationUrl || "";
    if (shop.branch && destinationUrl.startsWith("/shop/" + shop.slug + "/")) {
      try {
        const target = new URL(destinationUrl, "https://store.invalid");
        target.searchParams.set("branch", shop.branch);
        destinationUrl = target.pathname + target.search + target.hash;
      } catch {
        // Leave destination intact
      }
    }
    return { ...b, destinationUrl };
  });

  return (
    <BannerCarousel
      banners={normalized}
      carouselSettings={shop?.carouselSettings}
      shopName={shop?.shopName}
      variant={hero ? "hero" : "strip"}
      buildProductHref={(id) => url("/product/" + id)}
      formatPrice={money}
    />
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

function Listing({ items, title, list, setList, embeddedHome = false }) {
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

  const storeTypeTpl = getStoreTypeTemplate(shop.storeType);
  const facets = useMemo(
    () =>
      computeFilterFacets(
        categoryScopedItems,
        activeCategoryObj?.name || "",
        shop.storeType
      ),
    [categoryScopedItems, activeCategoryObj?.name, shop.storeType]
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
    <section className="py-2" id={embeddedHome ? "catalog-explorer" : undefined}>
      <div className="bar mb-4">
        <div>
          <h2>{view === "category" ? activeCategoryObj?.name || "All products" : title}</h2>
          {activeCategoryObj?.description ? (
            <p className="mt-0.5 text-xs text-ink-muted">{activeCategoryObj.description}</p>
          ) : null}
        </div>
        {!embeddedHome ? (
          <button className="textLink" onClick={() => browse()}>
            Shop home
          </button>
        ) : null}
      </div>

      <div className="flex items-start gap-6 lg:gap-8">
        <ProductFilterSidebar
          filterState={filterState}
          onChange={updateFilters}
          onClearAll={clearAllFilters}
          facets={facets}
          categories={categories}
          branches={shop.branches || []}
          brandLabel={storeTypeTpl.terminology.brandLabel}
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
            branches={shop.branches || []}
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
        branches={shop.branches || []}
        brandLabel={storeTypeTpl.terminology.brandLabel}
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
  const {
    shop,
    products,
    view,
    browse,
    saved,
    categories,
    category,
    query,
    recentIds,
    currentBranch,
    switchBranch,
  } = useStore();
  // Module 9: Homepage default presentation MUST always be GRID layout
  const [list, setList] = useState(false);
  const sections = shop.design.homepageSections;
  const storeTypeTpl = useMemo(
    () => getStoreTypeTemplate(shop.storeType),
    [shop.storeType]
  );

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
    all: [query ? "Search results" : storeTypeTpl.terminology.catalogTitle, products],
  };
  const themeId = resolveCanonicalThemeId(shop.design?.themeId, storeTypeTpl.defaultThemeId || "nexora");
  const themeProfile = getThemeLayoutProfile(themeId);
  const isEditorialTheme = themeProfile.isEditorial;
  const [title, items] = sectionsById[view] || sectionsById.all;

  const featuredBrands = useMemo(() => {
    const counts = new Map();
    for (const p of products) {
      if (p.brand) counts.set(p.brand, (counts.get(p.brand) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 10);
  }, [products]);

  function applyQuickFilter(qf) {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      for (const k of ["minPrice", "maxPrice", "sort", "brand"]) params.delete(k);
      for (const k of Array.from(params.keys())) {
        if (k.startsWith("attr_")) params.delete(k);
      }
      if (qf.minPrice) params.set("minPrice", qf.minPrice);
      if (qf.maxPrice) params.set("maxPrice", qf.maxPrice);
      if (qf.sort) params.set("sort", qf.sort);
      if (qf.brand) params.set("brand", qf.brand);
      if (qf.attributeKey && qf.attributeValue) {
        params.set(`attr_${qf.attributeKey}`, qf.attributeValue);
      }
      const qs = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }
    browse("all");
  }

  function collection(key, { useGrid = true, eyebrow = "", customTitle = "" } = {}) {
    const [defaultLabel, rows] = sectionsById[key];
    if (!rows.length) return null;
    const label = customTitle || defaultLabel;
    const max = key === "featured" ? sections.featuredProducts.maxItems || 8 : 8;
    const shouldGrid = useGrid || isEditorialTheme || !list;
    return (
      <section data-section-layout={shouldGrid ? "grid" : "rail"}>
        <Heading title={label} eyebrow={eyebrow} action={() => browse(key)} />
        <ProductGrid
          list={list}
          rail={!shouldGrid}
          items={rows.slice(0, list ? Math.min(4, max) : Math.min(8, max))}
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

          {/* Store-Type Industry Hero / Quick Discovery Strip */}
          <section
            aria-label={`${storeTypeTpl.label} discovery`}
            className="rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-card"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <span className="eyebrow">{storeTypeTpl.heroConfig.eyebrow}</span>
                {!hero.length ? (
                  <>
                    <h2 className="mt-1 font-display text-xl font-bold text-ink sm:text-2xl">
                      {storeTypeTpl.heroConfig.headline}
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      {storeTypeTpl.heroConfig.subheadline}
                    </p>
                  </>
                ) : null}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {storeTypeTpl.heroConfig.badges.map((badge) => (
                    <span
                      key={badge}
                      className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
              {!!products.length && (
                <button
                  type="button"
                  onClick={() => browse("all")}
                  className="shrink-0 rounded-control bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition hover:bg-primary-hover"
                >
                  Browse {products.length} {storeTypeTpl.terminology.productPlural} →
                </button>
              )}
            </div>

            {storeTypeTpl.heroConfig.quickFilters?.length > 0 && products.length > 0 ? (
              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Quick explore:
                </span>
                {storeTypeTpl.heroConfig.quickFilters.map((qf) => (
                  <button
                    key={qf.label}
                    type="button"
                    onClick={() => applyQuickFilter(qf)}
                    className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
                  >
                    {qf.label}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <Banners items={banners("CATEGORY_HEADER")} />

          {!!products.length && (
            <div className="bar shopBar">
              <button className="textLink" onClick={() => browse("all")}>
                Shop all {products.length} {storeTypeTpl.terminology.productPlural.toLowerCase()} →
              </button>
              <View list={list} setList={setList} />
            </div>
          )}

          {/* Industry-specific homepage section blueprint */}
          {(storeTypeTpl.homepageSections || []).map((sec) => {
            if (sec.type === "pharmacy_notice") {
              return (
                <section
                  key={sec.id}
                  aria-label="Prescription compliance notice"
                  className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950"
                >
                  <strong className="font-bold">Licensed Pharmacy Compliance:</strong>{" "}
                  Products marked <em>Rx Required</em> require valid prescription verification before checkout. Over-the-counter essentials can be ordered or picked up directly from stocked branches.
                </section>
              );
            }
            if (sec.type === "brand_strip") {
              if (!featuredBrands.length) return null;
              return (
                <section key={sec.id}>
                  <Heading title={sec.title} action={() => browse("all")} />
                  <div className="flex flex-wrap gap-2.5">
                    {featuredBrands.map((b) => (
                      <button
                        key={b.name}
                        type="button"
                        onClick={() => applyQuickFilter({ brand: b.name })}
                        className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-primary hover:text-primary"
                      >
                        <span>{b.name}</span>
                        <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] text-ink-muted">
                          {b.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            }
            if (sec.type === "price_ranges") {
              const priceQuick = (storeTypeTpl.heroConfig.quickFilters || []).filter(
                (q) => q.minPrice || q.maxPrice
              );
              if (!priceQuick.length || !products.length) return null;
              return (
                <section key={sec.id}>
                  <Heading title={sec.title} action={() => browse("all")} />
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {priceQuick.map((qf) => (
                      <button
                        key={qf.label}
                        type="button"
                        onClick={() => applyQuickFilter(qf)}
                        className="rounded-xl border border-border bg-surface p-3.5 text-left transition hover:border-primary hover:bg-primary/[0.03]"
                      >
                        <span className="block text-xs font-bold text-ink">{qf.label}</span>
                        <span className="mt-0.5 block text-[11px] text-ink-muted">
                          Explore range →
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            }
            if (sec.type === "category_spotlights") {
              return <Categories key={sec.id} />;
            }
            if (sec.type === "collection") {
              if (sec.key === "featured" && !sections.featuredProducts.enabled) return null;
              return (
                <div key={sec.id}>
                  {collection(sec.key, {
                    customTitle: sec.title,
                    useGrid: sec.grid || (sec.key === "featured" && themeProfile.useGridForFeatured),
                    eyebrow:
                      sec.key === "deals" && themeId === "popmart"
                        ? "Limited Offers"
                        : isEditorialTheme
                          ? "Curated Edit"
                          : "",
                  })}
                </div>
              );
            }
            return null;
          })}

          <Banners items={banners("MID_PAGE")} />
          {!!products.length && (
            <Listing
              key="home-catalog-explorer"
              items={products}
              title={storeTypeTpl.terminology.catalogTitle || "Explore Products"}
              list={list}
              setList={setList}
              embeddedHome
            />
          )}
          {groups.map((c) => {
            const rows = categoryItems(products, categories, c.id);
            return rows.length && (c.isFeatured || rows.length < products.length) ? (
              <section key={c.id}>
                <Heading
                  title={c.name}
                  eyebrow={isEditorialTheme ? "Collection" : ""}
                  action={() => browse("category", c.id)}
                />
                <ProductGrid list={list} items={rows.slice(0, 8)} />
              </section>
            ) : null;
          })}
          {!products.length && (
            <p className="blank">{storeTypeTpl.terminology.emptyCatalogText}</p>
          )}
          {recentlyViewed.length > 0 && (
            <section>
              <Heading title="Recently Viewed" />
              <ProductGrid list={list} items={recentlyViewed} />
            </section>
          )}
          {recommended.length > 0 && (
            <section>
              <Heading title="Recommended for You" action={() => browse("all")} />
              <ProductGrid list={list} items={recommended} />
            </section>
          )}

          {Array.isArray(shop.branches) && shop.branches.length > 0 && (
            <div id="branch-locator">
              <BranchAvailabilitySection
                title={storeTypeTpl.terminology.branchLocatorTitle}
                branches={shop.branches}
                activeBranchId={currentBranch?.id || null}
                mainBranchId={shop.mainBranchId || shop.fulfillmentBranchId || null}
                stockVisibility={Boolean(shop.operations?.stockVisibility)}
                allowManualBranchSwitch={shop.specs?.location?.allowManualBranchSwitch !== false}
                showMapByDefault
                onSelectBranch={(branch) => switchBranch?.(branch, { isManual: true })}
              />
            </div>
          )}
        </>
      )}
      <Trust />
    </div>
  );
}
