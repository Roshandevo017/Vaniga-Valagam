"use client";
import {usePublicCart, getMaxAllowedQuantity} from "./PublicCartContext";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

export const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

const paths = {
  bag: "M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  heart: "M12 21 3 12C-3 4 7 0 12 6c5-6 15-2 9 6Z",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M5 19 19 5",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1",
  filter: "M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6m8 4v6",
  box: "M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M8 4l9 5",
  truck:
    "M3 17V5h12v12H9m6-9h4l3 5v4h-2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  chat: "M5 18a10 10 0 1 1 4 3l-7 1 3-4ZM8 7c0 5 4 9 9 9l1-3-3-1-1 1-3-3 1-1-1-3-3 1Z",
  right: "m9 5 7 7-7 7",
  left: "m15 5-7 7 7 7",
  down: "m5 9 7 7 7-7",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  zoom: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
};
export function Icon({ name, size = 20, filled = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Photo({ src, alt = "", eager = false, icon = "box" }) {
  const [failed, setFailed] = useState("");
  return src && failed !== src ? (
    <img
      src={src}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      alt={alt}
      onError={() => setFailed(src)}
    />
  ) : (
    <span className="placeholder">
      <Icon name={icon} size={32} />
    </span>
  );
}

export function Drawer({ title, close, right = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-side={right ? "right" : "left"}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="bar">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function contains(product, q) {
  return [
    product.name,
    product.description,
    product.category,
    product.brand,
    product.sku,
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}

export function categoryItems(products, categories, id) {
  const ids = new Set([id]);
  for (const key of ids)
    for (const c of categories) if (c.parentCategoryId === key) ids.add(c.id);
  return products.filter((p) => ids.has(p.categoryId));
}

export function useStoreCart() {
  const cart = usePublicCart();
  const { products } = useStore();
  return useMemo(() => {
    const current = new Map(products.map((p) => [p.id, p]));
    const items = cart.items.map((item) => {
      const product = current.get(item.productId);
      const invalid = !product?.inStock || item.quantity > getMaxAllowedQuantity(product);
      return { ...item, invalid, sellingPrice: product?.sellingPrice ?? item.sellingPrice };
    });
    return {
      ...cart,
      items,
      blocked: items.some((item) => item.invalid),
      subtotal: items.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0),
    };
  }, [cart, products]);
}
