"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import {
  getNextCarouselIndex,
  isValidSafeBannerUrl,
  normalizeCarouselSettings,
  shouldAutoAdvanceCarousel,
} from "@/lib/shop/banners";

function SlideContent({ banner, shopName, buildProductHref, formatPrice, eager = false }) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasCopy = Boolean(
    banner.title ||
      banner.subtitle ||
      banner.description ||
      banner.ctaText ||
      (Array.isArray(banner.associatedProducts) && banner.associatedProducts.length > 0)
  );
  const hasHref = Boolean(banner.destinationUrl && isValidSafeBannerUrl(banner.destinationUrl));
  const associated = Array.isArray(banner.associatedProducts)
    ? banner.associatedProducts.slice(0, 3)
    : [];

  const media = (
    <div className={`vv-banner-media ${imgFailed ? "vv-banner-media--fallback" : ""}`}>
      {!imgFailed && banner.desktopImageUrl ? (
        <picture>
          {banner.mobileImageUrl ? (
            <source media="(max-width:650px)" srcSet={banner.mobileImageUrl} />
          ) : null}
          <img
            src={banner.desktopImageUrl}
            alt={banner.title || shopName || "Storefront banner"}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={eager ? "high" : "auto"}
            onError={() => setImgFailed(true)}
          />
        </picture>
      ) : (
        <div className="vv-banner-fallback-bg" aria-hidden="true" />
      )}
      {hasCopy ? (
        <div className="vv-banner-overlay">
          {banner.subtitle ? <span className="vv-banner-kicker">{banner.subtitle}</span> : null}
          {banner.title ? <strong className="vv-banner-title">{banner.title}</strong> : null}
          {banner.description ? <p className="vv-banner-desc">{banner.description}</p> : null}
          <div className="vv-banner-actions">
            {banner.ctaText && hasHref ? (
              <a href={banner.destinationUrl} className="vv-banner-cta">
                <span>{banner.ctaText}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            ) : null}
            {associated.length > 0 ? (
              <div className="vv-banner-products" aria-label="Featured banner products">
                {associated.map((ap) => {
                  const href = buildProductHref ? buildProductHref(ap.id) : `#product-${ap.id}`;
                  return (
                    <Link key={ap.id} href={href} className="vv-banner-product-chip">
                      {ap.imageUrl ? (
                        <img src={ap.imageUrl} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <ShoppingBag size={14} aria-hidden="true" />
                      )}
                      <span className="vv-banner-product-meta">
                        <span className="vv-banner-product-name">{ap.name}</span>
                        {formatPrice && Number.isFinite(Number(ap.sellingPrice)) ? (
                          <span className="vv-banner-product-price">
                            {formatPrice(ap.sellingPrice)}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );

  if (hasHref && associated.length === 0 && !banner.ctaText) {
    return (
      <a href={banner.destinationUrl} className="vv-banner-link">
        {media}
      </a>
    );
  }
  return media;
}

/**
 * Industry-aware storefront banner carousel respecting persisted sortOrder,
 * schedule filtering, carousel settings, pause states, swipe, and reduced motion.
 */
export default function BannerCarousel({
  banners = [],
  carouselSettings,
  fallbackBannerUrl = "",
  fallbackAlt = "",
  shopName = "",
  variant = "primary",
  loading = false,
  buildProductHref = null,
  formatPrice = null,
}) {
  const orderedBanners = useMemo(() => {
    if (!Array.isArray(banners) || banners.length === 0) return [];
    return banners
      .map((banner, index) => ({ banner, index }))
      .filter((entry) => entry.banner && entry.banner.desktopImageUrl)
      .sort((a, b) => {
        const orderA = Number.isFinite(Number(a.banner.sortOrder))
          ? Number(a.banner.sortOrder)
          : a.index;
        const orderB = Number.isFinite(Number(b.banner.sortOrder))
          ? Number(b.banner.sortOrder)
          : b.index;
        return orderA - orderB || a.index - b.index;
      })
      .map((entry) => entry.banner);
  }, [banners]);

  const settings = useMemo(() => normalizeCarouselSettings(carouselSettings), [carouselSettings]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartRef = useRef(null);

  const count = orderedBanners.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  useEffect(() => { setActiveIndex(0); }, [orderedBanners]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setPrefersReducedMotion(Boolean(mq?.matches));
    syncMotion();
    mq?.addEventListener?.("change", syncMotion);

    const onVis = () => setIsTabHidden(document.visibilityState === "hidden");
    onVis();
    document.addEventListener("visibilitychange", onVis);

    return () => {
      mq?.removeEventListener?.("change", syncMotion);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (
      !shouldAutoAdvanceCarousel({
        bannerCount: count,
        autoplay: settings.autoplay,
        isHovered,
        isFocused,
        isTabHidden,
        prefersReducedMotion,
      })
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => getNextCarouselIndex(prev, 1, count));
    }, settings.intervalMs);

    return () => window.clearInterval(timer);
  }, [
    count,
    settings.autoplay,
    settings.intervalMs,
    isHovered,
    isFocused,
    isTabHidden,
    prefersReducedMotion,
  ]);

  if (loading) {
    return (
      <section className={`vv-banner vv-banner--${variant} vv-banner--skeleton`} aria-busy="true" aria-label="Loading storefront banner">
        <div className="vv-banner-skeleton-box" />
      </section>
    );
  }

  if (count === 0) {
    if (!fallbackBannerUrl) return null;
    return (
      <section className={`vv-banner vv-banner--${variant} vv-banner--single`} aria-label="Store banner">
        <div className="vv-banner-media">
          <picture>
            <img alt={fallbackAlt || shopName || "Storefront banner"} src={fallbackBannerUrl} loading={variant === "hero" || variant === "primary" ? "eager" : "lazy"} />
          </picture>
        </div>
      </section>
    );
  }

  if (count === 1) {
    return (
      <section className={`vv-banner vv-banner--${variant} vv-banner--single`} aria-label={orderedBanners[0].title || "Store banner"}>
        <SlideContent
          banner={orderedBanners[0]}
          shopName={shopName}
          buildProductHref={buildProductHref}
          formatPrice={formatPrice}
          eager={variant === "hero" || variant === "primary"}
        />
      </section>
    );
  }

  const goStep = (step) => {
    setActiveIndex((prev) => getNextCarouselIndex(prev, step, count));
  };

  const handleTouchStart = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches?.[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      goStep(dx < 0 ? 1 : -1);
    }
  };

  return (
    <section
      className={`vv-banner vv-banner--${variant} vv-banner--carousel`}
      role="region"
      aria-roledescription="carousel"
      aria-label="Promotional banners"
      data-transition={settings.transitionStyle}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsFocused(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          goStep(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          goStep(1);
        }
      }}
    >
      <div
        className="vv-banner-viewport"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="vv-banner-track"
          style={
            settings.transitionStyle === "slide"
              ? { transform: `translateX(-${safeIndex * 100}%)` }
              : undefined
          }
        >
          {orderedBanners.map((banner, idx) => (
            <div
              key={banner.id}
              className={`vv-banner-slide ${idx === safeIndex ? "is-active" : ""}`}
              aria-hidden={idx !== safeIndex}
              inert={idx !== safeIndex}
            >
              <SlideContent
                banner={banner}
                shopName={shopName}
                buildProductHref={buildProductHref}
                formatPrice={formatPrice}
                eager={idx === 0 && (variant === "hero" || variant === "primary")}
              />
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="vv-banner-nav vv-banner-nav--prev"
        aria-label="Previous banner"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          goStep(-1);
        }}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="vv-banner-nav vv-banner-nav--next"
        aria-label="Next banner"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          goStep(1);
        }}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>

      <div className="vv-banner-dots" role="tablist" aria-label="Banner slides">
        {orderedBanners.map((banner, idx) => (
          <button
            key={banner.id}
            type="button"
            role="tab"
            className="vv-banner-dot"
            aria-selected={idx === safeIndex}
            aria-label={`Banner ${idx + 1}: ${banner.title || "Slide"}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setActiveIndex(idx);
            }}
          />
        ))}
      </div>
    </section>
  );
}
