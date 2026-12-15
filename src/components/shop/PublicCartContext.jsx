"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const PublicCartContext = createContext(null);

export function getMaxAllowedQuantity(item) {
  if (!item) return 1;
  const isBackorder = item.availabilityMode === "ALLOW_BACKORDER";
  const stockCap = isBackorder ? 999 : Math.max(1, Number(item.availableStock || 1));
  const maxOrderCap =
    Number(item.maxOrderQuantity || 0) > 0 ? Number(item.maxOrderQuantity) : 999;
  return Math.max(1, Math.min(stockCap, maxOrderCap));
}

export function PublicCartProvider({ businessSlug, children }) {
  const storageKey = `vaniga_shop_cart_${businessSlug}`;
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, hydrated, storageKey]);

  const addItem = useCallback((product, quantity = 1) => {
    if (product.inStock === false) return;
    const qty = Math.max(1, Math.floor(Number(quantity || 1)));
    const maxAllowed = getMaxAllowedQuantity(product);
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          variant: product.variant || next[idx].variant,
          sellingPrice: Number(product.sellingPrice || 0),
          availableStock: Number(product.availableStock || 0),
          availabilityMode: product.availabilityMode || "TRACK_INVENTORY",
          maxOrderQuantity: product.maxOrderQuantity || null,
          quantity: Math.min(maxAllowed, next[idx].quantity + qty),
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          variant: product.variant || "",
          sku: product.sku || "",
          sellingPrice: Number(product.sellingPrice || 0),
          imageUrl: product.imageUrl || "",
          unit: product.unit || "pcs",
          availableStock: Number(product.availableStock || 0),
          availabilityMode: product.availabilityMode || "TRACK_INVENTORY",
          maxOrderQuantity: product.maxOrderQuantity || null,
          quantity: Math.min(maxAllowed, qty),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId, quantity) => {
    const qty = Math.floor(Number(quantity || 0));
    setItems((prev) => {
      if (qty <= 0) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(getMaxAllowedQuantity(i), qty) }
          : i
      );
    });
  }, []);

  const changeVariant = useCallback((productId, variant) => {
    setItems(prev => prev.map(item => item.productId === productId ? { ...item, variant } : item));
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.sellingPrice || 0) * Number(i.quantity || 0), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      hydrated,
      itemCount,
      subtotal,
      addItem,
      updateQuantity,
      changeVariant,
      removeItem,
      clearCart,
    }),
    [items, hydrated, itemCount, subtotal, addItem, updateQuantity, changeVariant, removeItem, clearCart]
  );

  return <PublicCartContext.Provider value={value}>{children}</PublicCartContext.Provider>;
}

export function usePublicCart() {
  const ctx = useContext(PublicCartContext);
  if (!ctx) {
    throw new Error("usePublicCart must be used within PublicCartProvider");
  }
  return ctx;
}
