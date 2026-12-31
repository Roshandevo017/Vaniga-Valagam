"use client";

import dynamic from "next/dynamic";
import { useTranslation } from "@/components/providers/LanguageProvider";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { CardSkeleton, InlineLoadingBar, Spinner } from "@/components/ui/LoadingState";

const PosGstInvoiceView = dynamic(
  () => import("@/components/pos/PosGstInvoiceView").then((m) => m.PosGstInvoiceView),
  { loading: () => null }
);
import { fetchJsonWithTimeout, isAbortError, useLatestRequest } from "@/lib/utils/asyncRequest";
import { calculateServerBilling } from "@/lib/billing/billingService";
import { round2 } from "@/lib/gst/gst-rounding";
import {
  Banknote,
  Building,
  CreditCard,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";

const PosReservationVerifyModal = dynamic(
  () => import("@/components/pos/PosReservationVerifyModal").then((m) => m.PosReservationVerifyModal),
  { ssr: false }
);

const PosQrScannerModal = dynamic(
  () => import("@/components/pos/PosQrScannerModal").then((m) => m.PosQrScannerModal),
  { ssr: false }
);

const PosPaymentPanel = dynamic(
  () => import("@/components/pos/PosPaymentPanel").then((m) => m.PosPaymentPanel),
  { ssr: false }
);

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Chandigarh",
  "Andaman and Nicobar Islands",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Lakshadweep",
];

const EXPORT_DOC_OPTIONS = [
  { value: "LUT-DECLARED", label: "LUT (Letter of Undertaking)" },
  { value: "BOND-DECLARED", label: "Export Bond" },
  { value: "SHIPPING-BILL", label: "Customs Shipping Bill" },
  { value: "SEZ-ENDORSEMENT", label: "SEZ Authorized Officer Endorsement" },
];

export function PosTerminalClient() {
  const { formatDecimal, t: ui, translateStatus: localStatus } = useTranslation();
  const { session: authSession } = useAuth();
  const [activeTab, setActiveTab] = useState("pos"); // "pos" | "sales"
  const [verifyResvOpen, setVerifyResvOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);

  const [branches, setBranches] = useState([]);
  const [business, setBusiness] = useState(null);
  const [gstRegistrations, setGstRegistrations] = useState([]);
  const [products, setProducts] = useState([]);
  const [stockMap, setStockMap] = useState({});
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [permissions, setPermissions] = useState({
    canSell: true,
    canRefund: false,
    isBusinessWide: false,
  });

  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedProductType, setSelectedProductType] = useState("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState("ALL"); // "ALL" | "IN_STOCK" | "OUT_OF_STOCK"
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const searchContainerRef = useRef(null);
  const [salesQuery, setSalesQuery] = useState("");
  const [failedReceipt, setFailedReceipt] = useState(null);
  const [salesStatusFilter, setSalesStatusFilter] = useState("ALL");

  // Cart State
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [transactionType, setTransactionType] = useState("POS_COUNTER");
  const [deliveryState, setDeliveryState] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [billToName, setBillToName] = useState("");
  const [billToState, setBillToState] = useState("");
  const [exportDocType, setExportDocType] = useState("LUT_BOND");
  const [exportDocNumber, setExportDocNumber] = useState("LUT-DECLARED");
  const [orderDiscount, setOrderDiscount] = useState("0");
  const [offers, setOffers] = useState([]);
  const [loyaltyConfig, setLoyaltyConfig] = useState(null);
  const [offerCodeInput, setOfferCodeInput] = useState("");
  const [appliedOffers, setAppliedOffers] = useState([]); // [{ code, title, discountAmount }]
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [splitPayments, setSplitPayments] = useState([]);
  const [allowPartial, setAllowPartial] = useState(false);
  const [creditPaidNow, setCreditPaidNow] = useState("0");
  const [managerApproval, setManagerApproval] = useState(false);
  const [managerApprovalReason, setManagerApprovalReason] = useState("");
  const [khataAccount, setKhataAccount] = useState(null);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let active = true;
    if (!customerId) {
      setKhataAccount(null);
      return;
    }
    fetch(`/api/v1/khata/accounts/${customerId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success) {
          setKhataAccount(json.data?.account || null);
        }
      })
      .catch(() => {
        if (active) setKhataAccount(null);
      });
    return () => {
      active = false;
    };
  }, [customerId]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useSyncedFlash(error, feedback);

  // Receipt & Return Modals
  const [receiptDetail, setReceiptDetail] = useState(null);
  const [returnDetail, setReturnDetail] = useState(null);
  const [returnQtyMap, setReturnQtyMap] = useState({});
  const [returnMethod, setReturnMethod] = useState("CASH");
  const [returnReason, setReturnReason] = useState("");
  const { beginRequest, isCurrent } = useLatestRequest();

  const loadPosData = useCallback(async (qVal, stVal) => {
    const { requestId, signal } = beginRequest();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (stVal && stVal !== "ALL") params.set("status", stVal);

      const { res, json } = await fetchJsonWithTimeout(`/api/v1/sales?${params.toString()}`, {
        signal,
      });
      if (!isCurrent(requestId)) return;
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Unable to load POS data.");
        return;
      }
      const branchList = json.data.branches || [];
      setBranches(branchList);
      setBusiness(json.data.business || null);
      setGstRegistrations(json.data.gstRegistrations || []);
      setSelectedBranchId(
        (prev) =>
          prev ||
          (authSession?.activeBranch?.id &&
          branchList.some((b) => b.id === authSession.activeBranch.id)
            ? authSession.activeBranch.id
            : branchList[0]?.id || "")
      );
      setProducts(json.data.products || []);
      setStockMap(json.data.stockByBranchProduct || {});
      setCustomers(json.data.customers || []);
      setSales(json.data.sales || []);
      setOffers(json.data.offers || []);
      setLoyaltyConfig(json.data.loyaltyConfig || null);
      if (json.data.permissions) setPermissions(json.data.permissions);
    } catch (err) {
      if (isAbortError(err) || !isCurrent(requestId)) return;
      setError(err.message || "Network error while loading POS data.");
    } finally {
      if (isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [beginRequest, isCurrent, authSession?.activeBranch?.id]);

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      loadPosData(salesQuery, salesStatusFilter);
      return;
    }
    const timer = setTimeout(() => {
      loadPosData(salesQuery, salesStatusFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [salesQuery, salesStatusFilter, loadPosData]);

  function addToCart(product) {
    setError("");
    const avail = stockMap[`${selectedBranchId}:${product.id}`] ?? 0;
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        if (existing.quantity + 1 > avail) {
          setError(`Only ${avail} unit(s) available for ${product.name}.`);
          return prev;
        }
        return prev.map((c) =>
          c.productId === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      if (avail < 1) {
        setError(`${product.name} is out of stock in the selected branch.`);
        return prev;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unitPrice: Number(product.sellingPrice || 0),
          taxRate: Number(product.taxRate || 0),
          taxInclusive: Boolean(product.taxInclusive),
          quantity: 1,
          discountAmount: 0,
        },
      ];
    });
  }

  function handleQrProductResolved(product, stock) {
    const avail = Number(stock?.available ?? 0);
    setStockMap((prev) => ({
      ...prev,
      [`${selectedBranchId}:${product.id}`]: avail,
    }));
    // Keep authoritative price/tax in products state so liveQuote uses fresh DB values
    setProducts((prev) => {
      const idx = prev.findIndex((p) => p.id === product.id);
      if (idx === -1) return [...prev, product];
      const next = [...prev];
      next[idx] = { ...next[idx], ...product };
      return next;
    });

    let added = false;
    let rejectionMessage = "";

    // Perform duplicate-product and stock-limit checks atomically inside setCart(prev => ...)
    // so rapid consecutive QR scans cannot create duplicate lines or bypass branch stock.
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        if (existing.quantity + 1 > avail) {
          rejectionMessage = `Only ${avail} unit(s) available for ${product.name}.`;
          return prev;
        }
        added = true;
        return prev.map((c) =>
          c.productId === product.id
            ? {
                ...c,
                name: product.name,
                sku: product.sku,
                unitPrice: Number(product.sellingPrice || 0),
                taxRate: Number(product.taxRate || 0),
                taxInclusive: Boolean(product.taxInclusive),
                quantity: c.quantity + 1,
              }
            : c
        );
      }

      if (avail < 1) {
        rejectionMessage = `${product.name} is out of stock in the selected branch.`;
        return prev;
      }

      added = true;
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unitPrice: Number(product.sellingPrice || 0),
          taxRate: Number(product.taxRate || 0),
          taxInclusive: Boolean(product.taxInclusive),
          quantity: 1,
          discountAmount: 0,
        },
      ];
    });

    if (rejectionMessage) {
      setError(rejectionMessage);
    } else {
      setError("");
    }
    return added;
  }

  function updateCartQty(productId, nextQty) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }
    const avail = stockMap[`${selectedBranchId}:${productId}`] ?? 0;
    if (nextQty > avail) {
      setError(`Only ${avail} unit(s) available.`);
      return;
    }
    setError("");
    setCart((prev) =>
      prev.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c))
    );
  }

  const subtotalAmount = round2(
    cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  );
  const lineDiscountTotal = round2(
    cart.reduce((sum, item) => sum + (Number(item.discountAmount) || 0), 0)
  );
  const netBeforeOrderDisc = round2(Math.max(0, subtotalAmount - lineDiscountTotal));
  const parsedOrderDiscount = Math.max(0, Number(orderDiscount || 0));
  const offerDiscountTotal = round2(
    appliedOffers.reduce((sum, o) => sum + Number(o.discountAmount || 0), 0)
  );
  const combinedOrderLevelDisc = round2(
    Math.min(netBeforeOrderDisc, parsedOrderDiscount + offerDiscountTotal)
  );
  const taxableAmount = round2(Math.max(0, netBeforeOrderDisc - combinedOrderLevelDisc));

  let remainingAlloc = combinedOrderLevelDisc;
  const computedTaxTotal = round2(
    cart.reduce((sum, item, idx) => {
      const lineNet = round2(
        Math.max(0, item.quantity * item.unitPrice - (Number(item.discountAmount) || 0))
      );
      let share = 0;
      if (netBeforeOrderDisc > 0 && combinedOrderLevelDisc > 0) {
        share =
          idx === cart.length - 1
            ? round2(remainingAlloc)
            : round2((lineNet / netBeforeOrderDisc) * combinedOrderLevelDisc);
        share = Math.min(lineNet, Math.max(0, share));
        remainingAlloc = round2(remainingAlloc - share);
      }
      const lineTaxable = round2(Math.max(0, lineNet - share));
      if (!(item.taxRate > 0)) return sum;
      const lineTax = item.taxInclusive
        ? round2(lineTaxable - lineTaxable / (1 + item.taxRate / 100))
        : round2((lineTaxable * item.taxRate) / 100);
      return sum + lineTax;
    }, 0)
  );

  const totalExclusiveTax = round2(
    cart.reduce((sum, item, idx) => {
      if (!(item.taxRate > 0) || item.taxInclusive) return sum;
      const lineNet = round2(
        Math.max(0, item.quantity * item.unitPrice - (Number(item.discountAmount) || 0))
      );
      const ratio = netBeforeOrderDisc > 0 ? lineNet / netBeforeOrderDisc : 0;
      const lineTaxable = round2(Math.max(0, lineNet - ratio * combinedOrderLevelDisc));
      return sum + round2((lineTaxable * item.taxRate) / 100);
    }, 0)
  );

  const selectedCustomer = customers.find((c) => c.id === customerId) || null;
  const loyaltyRedeemValue =
    selectedCustomer && loyaltyConfig?.isEnabled && redeemPoints > 0
      ? round2(Number(redeemPoints) * Number(loyaltyConfig.redeemValuePerPoint || 0))
      : 0;
  const totalDiscountDisplay = round2(
    lineDiscountTotal + combinedOrderLevelDisc + loyaltyRedeemValue
  );
  const finalTotal = round2(
    Math.max(0, taxableAmount + totalExclusiveTax - loyaltyRedeemValue)
  );

  const cartSignature = JSON.stringify(
    cart.map((c) => ({
      id: c.productId,
      q: c.quantity,
      d: Number(c.discountAmount || 0),
    }))
  );

  // Sync delivery state/address when customer changes
  useEffect(() => {
    if (!customerId) {
      setDeliveryState("");
      setDeliveryAddress("");
      return;
    }
    const cust = customers.find((c) => c.id === customerId);
    if (cust) {
      setDeliveryState(cust.state || "");
      const addrParts = [cust.addressLine1, cust.city, cust.state, cust.postalCode].filter(
        Boolean
      );
      setDeliveryAddress(addrParts.join(", "));
    }
  }, [customerId, customers]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || null,
    [branches, selectedBranchId]
  );

  // Instant pure-JS bill quote (Supplier GSTIN, Place of Supply, Discounts, CGST/SGST/IGST, Loyalty)
  const liveQuote = useMemo(() => {
    if (cart.length === 0 || !selectedBranchId) return null;

    const discVal = orderDiscount === "" ? 0 : Math.max(0, Number(orderDiscount) || 0);
    const activeOfferObjects = appliedOffers
      .map((applied) => offers.find((o) => o.code === applied.code))
      .filter(Boolean);

    const billingInput = {
      items: cart.map((c) => ({
        productId: c.productId,
        quantity: c.quantity,
        discountAmount: Number(c.discountAmount || 0),
      })),
      productMap,
      orderDiscount: discVal,
      offers: activeOfferObjects,
      customer: selectedCustomer,
      business,
      branch: selectedBranch,
      gstRegistrations,
      transactionType,
      deliveryState: deliveryState || null,
      billToState: billToState || null,
      exportDocType,
      exportDocNumber: exportDocNumber || null,
      redeemPoints: customerId ? Number(redeemPoints || 0) : 0,
      loyaltyConfig,
      canOverrideDiscounts: permissions.canSell,
    };

    const result = calculateServerBilling(billingInput);
    if (result.valid) {
      return { ...result, quoteWarning: null };
    }

    // If loyalty or discount validation failed mid-input, keep totals visible with an inline warning
    if (billingInput.redeemPoints > 0) {
      const fallback = calculateServerBilling({ ...billingInput, redeemPoints: 0 });
      if (fallback.valid) {
        return { ...fallback, quoteWarning: result.message };
      }
    }

    return { quoteWarning: result.message };
  }, [
    cart,
    selectedBranchId,
    selectedBranch,
    productMap,
    orderDiscount,
    appliedOffers,
    offers,
    selectedCustomer,
    customerId,
    business,
    gstRegistrations,
    transactionType,
    deliveryState,
    billToState,
    exportDocType,
    exportDocNumber,
    redeemPoints,
    loyaltyConfig,
    permissions.canSell,
  ]);

  // Re-evaluate applied promo codes whenever cart items/quantities change
  useEffect(() => {
    if (appliedOffers.length === 0) return;
    if (cart.length === 0) {
      setAppliedOffers([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const payloadItems = cart.map((c) => ({
        productId: c.productId,
        quantity: c.quantity,
        discountAmount: Number(c.discountAmount || 0),
      }));
      const results = await Promise.all(
        appliedOffers.map(async (applied) => {
          try {
            const res = await fetch("/api/v1/offers/validate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: applied.code, items: payloadItems }),
            });
            const json = await res.json();
            if (res.ok && json.success) {
              return {
                offer: {
                  code: json.data.offer.code,
                  name: json.data.offer.name,
                  discountAmount: json.data.discountAmount,
                },
                removedMessage: null,
              };
            }
            return {
              offer: null,
              removedMessage: json?.error?.message || `Offer ${applied.code} no longer applies.`,
            };
          } catch {
            return { offer: applied, removedMessage: null };
          }
        })
      );
      const updated = results.map((r) => r.offer).filter(Boolean);
      const removedMessages = results.map((r) => r.removedMessage).filter(Boolean);
      if (!cancelled) {
        setAppliedOffers(updated);
        if (removedMessages.length > 0) {
          setError(removedMessages[0]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSignature]);

  async function handleApplyOffer(codeToApply) {
    const code = String(codeToApply || offerCodeInput || "").trim().toUpperCase();
    if (!code || cart.length === 0) return;
    if (appliedOffers.some((o) => o.code === code)) {
      setError(`Offer ${code} is already applied.`);
      return;
    }
    setError("");
    try {
      const res = await fetch("/api/v1/offers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
            discountAmount: Number(c.discountAmount || 0),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Offer is not eligible for this cart.");
        return;
      }
      setAppliedOffers((prev) => [
        ...prev,
        {
          code: json.data.offer.code,
          name: json.data.offer.name,
          discountAmount: json.data.discountAmount,
        },
      ]);
      setOfferCodeInput("");
    } catch {
      setError("Failed to validate offer.");
    }
  }

  async function handleCheckout(saleStatus) {
    if (submitting || cart.length === 0 || !selectedBranchId) return;
    const discVal = orderDiscount === "" ? 0 : Number(orderDiscount);
    if (!Number.isFinite(discVal) || discVal < 0) {
      setError("Order discount must be a non-negative number.");
      return;
    }
    if (discVal > netBeforeOrderDisc) {
      setError("Order discount cannot exceed the eligible subtotal.");
      return;
    }
    setSubmitting(true);
    setError("");
    setFeedback("");

    try {
      const res = await fetch("/api/v1/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: selectedBranchId,
          customerId: customerId || null,
          transactionType,
          deliveryState: deliveryState || null,
          deliveryAddress: deliveryAddress || null,
          billToName: billToName || null,
          billToState: billToState || null,
          exportDocType,
          exportDocNumber: exportDocNumber || null,
          idempotencyKey: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          status: saleStatus,
          orderDiscount: discVal,
          offerCodes: appliedOffers.map((o) => o.code),
          redeemPoints: customerId ? Number(redeemPoints || 0) : 0,
          paymentMethod,
          ...(splitPayments.length > 0
            ? {
                payments: splitPayments
                  .filter((p) => Number(p.amount) > 0)
                  .map((p) => ({
                    method: p.method,
                    amount: Number(p.amount),
                    referenceNumber: p.referenceNumber || null,
                    intentId: p.intentId || null,
                  })),
                allowPartial,
              }
            : {}),
          ...(paymentMethod === "CREDIT" && splitPayments.length === 0
            ? {
                amountPaid: Math.max(0, Number(creditPaidNow || 0)),
                managerApproval,
                managerApprovalReason: managerApprovalReason || null,
              }
            : {}),
          referenceNumber: referenceNumber || null,
          notes: notes || null,
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
            discountAmount: Number(c.discountAmount || 0),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to process sale.");
        return;
      }

      setFeedback(
        `Sale ${json.data.sale.saleNumber} (${json.data.sale.status}) recorded.`
      );
      setReceiptDetail(json.data);
      setCart([]);
      setTransactionType("POS_COUNTER");
      setBillToName("");
      setBillToState("");
      setExportDocType("LUT_BOND");
      setExportDocNumber("LUT-DECLARED");
      setOrderDiscount("0");
      setAppliedOffers([]);
      setOfferCodeInput("");
      setRedeemPoints(0);
      setCreditPaidNow("0");
      setSplitPayments([]);
      setAllowPartial(false);
      setManagerApproval(false);
      setManagerApprovalReason("");
      setReferenceNumber("");
      setNotes("");
      await loadPosData(salesQuery, salesStatusFilter);
    } catch {
      setError("Network error while processing sale.");
    } finally {
      setSubmitting(false);
    }
  }

  async function openSaleReceipt(saleId) {
    setFailedReceipt(null);
    try {
      const res = await fetch(`/api/v1/sales/${saleId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json?.success || !json.data) throw new Error("Receipt unavailable");
      setReceiptDetail(json.data);
    } catch {
      setFailedReceipt(saleId);
    }
  }

  async function openReturnModal(saleId) {
    try {
      const res = await fetch(`/api/v1/sales/${saleId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) return;
      const map = {};
      for (const item of json.data.items || []) {
        map[item.id] = 0;
      }
      setReturnQtyMap(map);
      setReturnMethod("CASH");
      setReturnReason("");
      setReturnDetail(json.data);
    } catch {
      setError("Unable to load sale for return.");
    }
  }

  async function handleReturnSubmit(e) {
    e.preventDefault();
    if (!returnDetail) return;
    setSubmitting(true);
    setError("");
    setFeedback("");
    try {
      const items = Object.entries(returnQtyMap)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([saleItemId, qty]) => ({ saleItemId, quantityReturned: Number(qty) }));

      const res = await fetch(`/api/v1/sales/${returnDetail.sale.id}/returns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          refundMethod: returnMethod,
          reason: returnReason || "Customer return",
          items,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to process return.");
        return;
      }
      setFeedback("Return recorded and stock restored.");
      setReturnDetail(null);
      setReceiptDetail(json.data);
      await loadPosData(salesQuery, salesStatusFilter);
    } catch {
      setError("Network error while processing return.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePendingAction(saleId, action) {
    setSubmitting(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/v1/sales/${saleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, paymentMethod: "CASH" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Unable to update sale.");
        return;
      }
      setFeedback(`Sale updated (${json.data.sale.status}).`);
      await loadPosData(salesQuery, salesStatusFilter);
    } catch {
      setError("Network error while updating sale.");
    } finally {
      setSubmitting(false);
    }
  }

  const categoryOptions = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (p.branchId && selectedBranchId && p.branchId !== selectedBranchId) continue;
      const catName = p.categoryName || p.category?.name;
      if (catName) map.set(catName, catName);
    }
    return ["ALL", ...Array.from(map.values()).sort((a, b) => a.localeCompare(b))];
  }, [products, selectedBranchId]);

  const productTypeOptions = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (p.branchId && selectedBranchId && p.branchId !== selectedBranchId) continue;
      const pt = String(p.productType || "").trim();
      if (pt) map.set(pt, pt);
    }
    return ["ALL", ...Array.from(map.values()).sort((a, b) => a.localeCompare(b))];
  }, [products, selectedBranchId]);

  const hasActiveFilters =
    selectedCategory !== "ALL" ||
    selectedProductType !== "ALL" ||
    availabilityFilter !== "ALL" ||
    priceMin !== "" ||
    priceMax !== "" ||
    productQuery.trim() !== "";

  function clearProductFilters() {
    setSelectedCategory("ALL");
    setSelectedProductType("ALL");
    setAvailabilityFilter("ALL");
    setPriceMin("");
    setPriceMax("");
    setProductQuery("");
    setSearchDropdownOpen(false);
    setActiveSuggestionIdx(-1);
  }

  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setSearchDropdownOpen(false);
        setActiveSuggestionIdx(-1);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const cartQtyMap = useMemo(() => {
    const m = new Map();
    for (const item of cart) m.set(item.productId, item.quantity);
    return m;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const minVal = priceMin === "" ? null : Number(priceMin);
    const maxVal = priceMax === "" ? null : Number(priceMax);

    return products.filter((p) => {
      if (p.branchId && selectedBranchId && p.branchId !== selectedBranchId) return false;
      if (selectedCategory !== "ALL") {
        const catName = p.categoryName || p.category?.name || "";
        if (catName !== selectedCategory) return false;
      }
      if (selectedProductType !== "ALL") {
        const pt = String(p.productType || "").trim();
        if (pt !== selectedProductType) return false;
      }
      const avail = stockMap[`${selectedBranchId}:${p.id}`] ?? 0;
      if (availabilityFilter === "IN_STOCK" && avail <= 0) return false;
      if (availabilityFilter === "OUT_OF_STOCK" && avail > 0) return false;

      const price = Number(p.sellingPrice || 0);
      if (minVal !== null && Number.isFinite(minVal) && price < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && price > maxVal) return false;

      if (!q) return true;
      return [p.name, p.sku, p.barcode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [
    products,
    selectedBranchId,
    selectedCategory,
    selectedProductType,
    availabilityFilter,
    priceMin,
    priceMax,
    productQuery,
    stockMap,
  ]);

  const searchSuggestions = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        if (p.branchId && selectedBranchId && p.branchId !== selectedBranchId) return false;
        return [p.name, p.sku, p.barcode]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      })
      .slice(0, 8);
  }, [products, selectedBranchId, productQuery]);

  function handleSelectSuggestion(product) {
    addToCart(product);
    setSearchDropdownOpen(false);
    setActiveSuggestionIdx(-1);
  }

  function handleSearchKeyDown(e) {
    if (e.key === "Escape") {
      setSearchDropdownOpen(false);
      setActiveSuggestionIdx(-1);
      return;
    }
    if (!searchDropdownOpen && productQuery.trim() && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setSearchDropdownOpen(true);
      setActiveSuggestionIdx(0);
      e.preventDefault();
      return;
    }
    if (!searchDropdownOpen || searchSuggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev < searchSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev > 0 ? prev - 1 : searchSuggestions.length - 1
      );
    } else if (e.key === "Enter" && activeSuggestionIdx >= 0 && activeSuggestionIdx < searchSuggestions.length) {
      e.preventDefault();
      handleSelectSuggestion(searchSuggestions[activeSuggestionIdx]);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switch & Branch Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            aria-pressed={activeTab === "pos"}
            onClick={() => setActiveTab("pos")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "pos" ? "bg-brand-600 text-white" : "text-ink-muted"
            }`}
          >
            {ui("operations.pOSCounter")}
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "sales"}
            onClick={() => setActiveTab("sales")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "sales" ? "bg-brand-600 text-white" : "text-ink-muted"
            }`}
          >
            {ui("operations.salesInvoices")} ({sales.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVerifyResvOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-600/30 bg-brand-50/70 px-3.5 py-2.5 text-xs font-semibold text-brand-700 shadow-xs transition hover:bg-brand-100/80"
          >
            <QrCode className="size-4" aria-hidden="true" />
            Verify Reservation
          </button>

          <select
            aria-label={ui("dashboard.branchFilter")}
            value={selectedBranchId}
            onChange={(e) => {
              setError("");
              setFeedback("");
              setSelectedBranchId(e.target.value);
            }}
            className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-semibold text-ink shadow-xs focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {ui("dashboard.branchFilter")}: {b.code} · {b.name}
                {b.state ? ` (${b.state})` : ""}
                {b.gstRegistration?.gstin ? ` · ${b.gstRegistration.gstin}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activeTab === "pos" ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(22rem,42fr)_minmax(0,58fr)]">
          {/* POS Counter & Product Catalog (RIGHT SIDE on desktop) */}
          <div
            id="pos-products"
            tabIndex={-1}
            className="scroll-mt-28 space-y-3 xl:col-start-2 xl:row-start-1 xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7rem)] xl:overflow-y-auto xl:pr-0.5"
          >
            <a
              href="#pos-bill"
              className="sticky top-[calc(var(--bar)+0.5rem)] z-10 inline-flex min-h-11 items-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-on-primary shadow-elevated xl:hidden"
            >
              <ShoppingCart className="size-4" aria-hidden="true" />
              {ui("operations.currentBill")} ({cart.length})
            </a>

            <div className="rounded-card border border-border bg-surface p-3 shadow-card space-y-2.5">
              {/* Search Bar + Autocomplete Dropdown + QR Scanner */}
              <div className="flex items-center gap-2">
                <div ref={searchContainerRef} className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    aria-label={ui("operations.scanBarcodeOrSearchProductByNameSKU")}
                    aria-expanded={searchDropdownOpen && Boolean(productQuery.trim())}
                    aria-controls="pos-search-suggestions"
                    aria-autocomplete="list"
                    role="combobox"
                    type="search"
                    value={productQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductQuery(val);
                      setSearchDropdownOpen(Boolean(val.trim()));
                      setActiveSuggestionIdx(-1);
                    }}
                    onFocus={() => {
                      if (productQuery.trim()) setSearchDropdownOpen(true);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={ui("operations.scanBarcodeOrSearchProductByNameSKU")}
                    className="min-h-10 w-full rounded-xl border border-border bg-porcelain py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />

                  {searchDropdownOpen && productQuery.trim() ? (
                    <div
                      id="pos-search-suggestions"
                      role="listbox"
                      className="absolute top-full right-0 left-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-elevated"
                    >
                      {searchSuggestions.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-ink-muted">
                          No products match &ldquo;{productQuery.trim()}&rdquo;.
                        </div>
                      ) : (
                        searchSuggestions.map((p, idx) => {
                          const avail = stockMap[`${selectedBranchId}:${p.id}`] ?? 0;
                          const isHighlighted = idx === activeSuggestionIdx;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              role="option"
                              aria-selected={isHighlighted}
                              onMouseEnter={() => setActiveSuggestionIdx(idx)}
                              onClick={() => handleSelectSuggestion(p)}
                              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                                isHighlighted
                                  ? "bg-brand-50 text-ink"
                                  : "hover:bg-surface-muted/70 text-ink"
                              }`}
                            >
                              <div className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-surface-muted/70 text-ink-muted">
                                {p.imageUrl ? (
                                  <img
                                    src={p.imageUrl}
                                    alt=""
                                    width={32}
                                    height={32}
                                    loading="lazy"
                                    decoding="async"
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  <Package className="size-3.5" aria-hidden="true" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-semibold text-ink">
                                  {p.name}
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px] text-ink-muted">
                                  <span className="font-mono">{p.sku}</span>
                                  {p.category?.name ? (
                                    <span>· {p.category.name}</span>
                                  ) : null}
                                </div>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-0.5">
                                <span className="text-xs font-bold text-primary tabular-nums">
                                  {formatDecimal(Number(p.sellingPrice || 0))}
                                </span>
                                <Badge
                                  tone={avail > 0 ? "success" : "danger"}
                                  className="px-1.5 py-0 text-[9px]"
                                >
                                  {avail > 0 ? `${avail} in stock` : "Out"}
                                </Badge>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setQrScannerOpen(true)}
                  disabled={!selectedBranchId}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-50"
                  title="Scan Product QR Code"
                >
                  <QrCode className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Scan QR</span>
                </button>
              </div>

              {/* Compact Filters */}
              <div className="space-y-2 border-t border-border/60 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                    <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                    <span>Filters</span>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-ink tabular-nums">
                      {filteredProducts.length}
                    </span>
                  </div>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={clearProductFilters}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-danger transition hover:bg-danger-50"
                    >
                      <X className="size-3" aria-hidden="true" />
                      Clear Filters
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
                  <select
                    aria-label="Product Category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="min-w-0 rounded-lg border border-border bg-porcelain px-2 py-1.5 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  >
                    <option value="ALL">All Categories</option>
                    {categoryOptions
                      .filter((c) => c !== "ALL")
                      .map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                  </select>

                  <select
                    aria-label="Product Type"
                    value={selectedProductType}
                    onChange={(e) => setSelectedProductType(e.target.value)}
                    className="min-w-0 rounded-lg border border-border bg-porcelain px-2 py-1.5 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  >
                    <option value="ALL">All Types</option>
                    {productTypeOptions
                      .filter((pt) => pt !== "ALL")
                      .map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                  </select>

                  <select
                    aria-label="Availability"
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.target.value)}
                    className="min-w-0 rounded-lg border border-border bg-porcelain px-2 py-1.5 text-xs text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  >
                    <option value="ALL">All Stock</option>
                    <option value="IN_STOCK">In Stock</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                  </select>

                  <div className="flex min-w-0 items-center gap-1">
                    <input
                      aria-label="Minimum Price"
                      type="number"
                      min="0"
                      step="1"
                      inputMode="decimal"
                      value={priceMin}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v.startsWith("-")) return;
                        setPriceMin(v);
                      }}
                      placeholder="Min ₹"
                      className="w-full min-w-0 rounded-lg border border-border bg-porcelain px-2 py-1.5 text-xs text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                    <span className="text-[10px] text-ink-muted">-</span>
                    <input
                      aria-label="Maximum Price"
                      type="number"
                      min="0"
                      step="1"
                      inputMode="decimal"
                      value={priceMax}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v.startsWith("-")) return;
                        setPriceMax(v);
                      }}
                      placeholder="Max ₹"
                      className="w-full min-w-0 rounded-lg border border-border bg-porcelain px-2 py-1.5 text-xs text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </div>
                </div>
              </div>
            </div>

            {loading && products.length === 0 ? (
              <CardSkeleton
                count={6}
                columnsClass="grid grid-cols-2 gap-2.5 sm:gap-3"
                heightClass="h-28"
              />
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-card border border-dashed border-border bg-surface p-8 text-center text-sm text-ink-muted">
                <div>{ui("operations.noMatchingActiveProductsFound")}</div>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={clearProductFilters}
                    className="mt-2 text-xs font-semibold text-primary underline hover:text-primary-hover"
                  >
                    Clear Filters
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {filteredProducts.map((p) => {
                  const avail = stockMap[`${selectedBranchId}:${p.id}`] ?? 0;
                  const inCartQty = cartQtyMap.get(p.id) || 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      className={`group relative flex min-h-28 min-w-0 flex-col justify-between rounded-card border p-2.5 text-left shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-elevated active:scale-[0.99] sm:p-3 ${
                        inCartQty > 0
                          ? "border-primary bg-brand-50/40 ring-1 ring-primary/25"
                          : "border-border bg-surface hover:border-border-strong"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-surface-muted/70 text-ink-muted">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt=""
                              width={44}
                              height={44}
                              loading="lazy"
                              decoding="async"
                              className="size-full object-cover"
                            />
                          ) : (
                            <Package className="size-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-mono text-[10px] font-semibold text-ink-muted">
                              {p.sku}
                            </span>
                            <Badge tone={avail > 0 ? "success" : "danger"} className="px-1.5 py-0 text-[10px]">
                              {avail}
                            </Badge>
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug text-ink sm:text-[13px]">
                            {p.name}
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex w-full items-center justify-between gap-1.5 border-t border-border/60 pt-2 text-xs">
                        <div className="min-w-0">
                          <span className="text-sm font-extrabold text-primary tabular-nums">
                            {formatDecimal(Number(p.sellingPrice || 0))}
                          </span>
                          <span className="ml-1.5 hidden text-[10px] text-ink-muted sm:inline">
                            {p.taxRate ? `GST ${p.taxRate}%` : "No Tax"}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {inCartQty > 0 ? (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                              ×{inCartQty}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-primary/30 bg-brand-50/70 px-2 py-0.5 text-[10px] font-semibold text-primary transition group-hover:bg-primary group-hover:text-on-primary">
                              <Plus className="size-2.5" aria-hidden="true" />
                              Add
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cart & Billing (CENTER column on desktop) */}
          <div id="pos-bill" tabIndex={-1} className="scroll-mt-28 space-y-4 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5 xl:col-start-1 xl:row-start-1 xl:sticky xl:top-24 xl:max-h-[calc(100dvh-7rem)] xl:overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">{ui("operations.currentBill")}</h2>
              <a className="inline-flex min-h-11 items-center text-accent xl:hidden" href="#pos-products">{ui("navigation.items.products")}</a>
            </div>

            <div>
              <label className="block min-w-0">
                <span className="block text-xs font-semibold text-ink">{ui("operations.customer")}</span>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                >
                  <option value="">{ui("operations.walkInCustomer")}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.phone})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-ink-muted">
                {ui("operations.selectAProductToAddItToTheBill")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/40 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-ink">
                        {item.name}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-ink-muted tabular-nums">
                        {formatDecimal(item.unitPrice)} &times; {item.quantity} ={" "}
                        <span className="font-bold text-ink">
                          {formatDecimal(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        aria-label={`Decrease ${item.name} quantity`}
                        className="grid size-8 place-items-center rounded-lg border border-border bg-surface text-ink transition hover:border-primary hover:text-primary"
                      >
                        {item.quantity === 1 ? (
                          <Trash2 className="size-3.5 text-danger" aria-hidden="true" />
                        ) : (
                          <Minus className="size-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <span className="min-w-6 text-center text-xs font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        aria-label={`Increase ${item.name} quantity`}
                        className="grid size-8 place-items-center rounded-lg border border-border bg-surface text-ink transition hover:border-primary hover:text-primary"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block min-w-0">
                  <span className="block text-xs font-semibold text-ink">
                    {ui("operations.orderDiscount")}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    value={orderDiscount}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw.startsWith("-")) return;
                      setOrderDiscount(raw);
                    }}
                    onBlur={(e) => {
                      const raw = e.target.value;
                      const num = raw === "" ? 0 : Number(raw);
                      setOrderDiscount(
                        Number.isFinite(num) && num >= 0 ? String(num) : "0"
                      );
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                </label>
              </div>
              <div className="sm:col-span-2">
                <span className="block text-xs font-semibold text-ink">
                  {ui("operations.paymentMethod")}
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {[
                    { id: "CASH", label: ui("operations.cash"), Icon: Banknote },
                    { id: "UPI", label: "UPI", Icon: Smartphone },
                    { id: "DEBIT_CARD", label: "Debit Card", Icon: CreditCard },
                    { id: "CREDIT_CARD", label: "Credit Card", Icon: CreditCard },
                    { id: "BANK_TRANSFER", label: "Bank", Icon: Building },
                    { id: "CREDIT", label: "Khata", Icon: Wallet },
                    { id: "OTHER", label: ui("operations.other"), Icon: Wallet },
                  ].map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={paymentMethod === id}
                      onClick={() => setPaymentMethod(id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-semibold transition ${
                        paymentMethod === id
                          ? "border-primary bg-brand-50 text-primary shadow-xs"
                          : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                      }`}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                {khataAccount && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-[11px]">
                    <span>
                      Khata: <strong>{khataAccount.isEnabled ? "Enabled" : "Disabled"}</strong>
                    </span>
                    <span>
                      Outstanding: <strong className={khataAccount.outstandingBalance > 0 ? "text-danger" : "text-ink"}>₹{Number(khataAccount.outstandingBalance || 0).toFixed(2)}</strong>
                    </span>
                    <span>
                      Limit: <strong>₹{Number(khataAccount.creditLimit || 0).toFixed(2)}</strong>
                    </span>
                    <span>
                      Available: <strong className="text-success">₹{Number(khataAccount.availableCredit || 0).toFixed(2)}</strong>
                    </span>
                  </div>
                )}
                {paymentMethod === "CREDIT" && (
                  <div className="mt-2 space-y-2 rounded-xl border border-warning/40 bg-warning-50/50 p-3 text-xs">
                    <div className="font-semibold text-ink">Pay Later / Digital Khata Credit Sale</div>
                    {!customerId && (
                      <div className="text-[11px] text-danger">Select a registered customer above to bill on Khata credit.</div>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] text-ink-muted">
                        Upfront Partial Payment (₹)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={creditPaidNow}
                          onChange={(e) => setCreditPaidNow(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                        />
                      </label>
                      <div className="flex flex-col justify-end text-[11px] text-ink-muted">
                        <span>Remaining added to Khata ledger automatically on checkout.</span>
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 text-[11px] text-ink">
                      <input
                        type="checkbox"
                        checked={managerApproval}
                        onChange={(e) => setManagerApproval(e.target.checked)}
                      />
                      Manager approval (required if exceeding credit limit)
                    </label>
                    {managerApproval && (
                      <input
                        type="text"
                        placeholder="Manager approval reason..."
                        value={managerApprovalReason}
                        onChange={(e) => setManagerApprovalReason(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>

            <input aria-label="Payment Ref # (optional)"
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Payment Ref # (optional)"
              className="w-full rounded-xl border border-border px-3 py-2 text-xs"
            />

            <PosPaymentPanel
              branchId={selectedBranchId}
              totalAmount={liveQuote?.valid ? Number(liveQuote.totalAmount || 0) : Number(finalTotal || 0)}
              paymentMethod={paymentMethod}
              splitPayments={splitPayments}
              onSplitPaymentsChange={setSplitPayments}
              allowPartial={allowPartial}
              onAllowPartialChange={setAllowPartial}
              onReferenceChange={(ref) => {
                if (ref) setReferenceNumber(ref);
              }}
              onVerifiedIntent={(intent) => {
                if (intent?.providerPaymentId || intent?.txnRef) {
                  setReferenceNumber(intent.providerPaymentId || intent.txnRef);
                }
              }}
            />

            {/* Supply Type & Delivery State for GST Place of Supply */}
            <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
              <div className="font-semibold text-ink">Supply &amp; Place of Supply</div>
              <select
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="POS_COUNTER">Over the Counter (In-Store Pickup)</option>
                <option value="DELIVERY">Delivery / Dispatch (Bill-To / Ship-To)</option>
                <option value="EXPORT">Export / SEZ (Zero-Rated)</option>
              </select>
              {transactionType === "DELIVERY" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                        Ship-To / Delivery State
                      </span>
                      <select
                        value={deliveryState}
                        onChange={(e) => setDeliveryState(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                      >
                        <option value="">Same as Supplying Branch</option>
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div>
                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                        Bill-To State (3rd Party)
                      </span>
                      <select
                        value={billToState}
                        onChange={(e) => setBillToState(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                      >
                        <option value="">Same as Ship-To (Direct Delivery)</option>
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ) : null}
              {transactionType === "EXPORT" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                        Export / SEZ Treatment
                      </span>
                      <select
                        value={exportDocType}
                        onChange={(e) => setExportDocType(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                      >
                        <option value="LUT_BOND">Under LUT / Bond (0% Zero-Rated)</option>
                        <option value="IGST_PAID">With Payment of IGST</option>
                      </select>
                    </label>
                  </div>
                  <div>
                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                        Supporting Document
                      </span>
                      <select
                        value={exportDocNumber || "LUT-DECLARED"}
                        onChange={(e) => setExportDocNumber(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                      >
                        {EXPORT_DOC_OPTIONS.map((doc) => (
                          <option key={doc.value} value={doc.value}>
                            {doc.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Promotional Offers & Loyalty Redemption */}
            <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
              <div className="font-semibold text-ink">Promo Code (Optional)</div>
              <div className="flex gap-2">
                <input aria-label="Enter promo code (optional)"
                  type="text"
                  value={offerCodeInput}
                  onChange={(e) => setOfferCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter promo code (optional)"
                  className="flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-xs uppercase text-ink"
                />
                <button
                  type="button"
                  disabled={!offerCodeInput.trim() || cart.length === 0}
                  onClick={() => handleApplyOffer(offerCodeInput)}
                  className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {ui("operations.apply")}
                </button>
              </div>
              {offers.length > 0 ? (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) handleApplyOffer(e.target.value);
                  }}
                  className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                >
                  <option value="">Quick-select active offer...</option>
                  {offers.map((o) => (
                    <option key={o.id} value={o.code}>
                      {o.code} - {o.name} (
                      {o.discountType === "PERCENTAGE"
                        ? `${o.discountValue}%`
                        : `₹${o.discountValue}`}
                      )
                    </option>
                  ))}
                </select>
              ) : null}
              {appliedOffers.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {appliedOffers.map((o) => (
                    <span
                      key={o.code}
                      className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2.5 py-0.5 font-semibold text-success"
                    >
                      {o.code} (-{formatDecimal(o.discountAmount)})
                      <button
                        type="button"
                        onClick={() =>
                          setAppliedOffers((prev) =>
                            prev.filter((item) => item.code !== o.code)
                          )
                        }
                        className="ml-1 text-success hover:underline"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              {selectedCustomer && loyaltyConfig?.isEnabled ? (
                <div className="border-t border-border pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink">
                      Loyalty Points (Avail: {selectedCustomer.loyaltyPoints || 0})
                    </span>
                    <span className="text-ink-muted">
                      1 pt = ₹{formatDecimal(Number(loyaltyConfig.redeemValuePerPoint || 0))}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={Number(selectedCustomer.loyaltyPoints || 0)}
                    value={redeemPoints}
                    onChange={(e) => setRedeemPoints(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Points to redeem"
                    className="mt-1 w-full rounded-lg border border-border px-2.5 py-1.5 text-xs"
                  />
                </div>
              ) : null}
            </div>

            <div className="space-y-1 rounded-xl border border-border bg-surface-muted/60 p-3.5 text-xs">
              {liveQuote?.valid ? (
                <div className="mb-2 space-y-0.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] text-ink-muted">
                  <div>
                    <span className="font-semibold text-ink">{ui("operations.supplier")}:</span>{" "}
                    {business?.name ? `${business.name} · ` : ""}
                    {branches.find((b) => b.id === selectedBranchId)?.code || "—"} (
                    {liveQuote.supplierState || "—"})
                  </div>
                  <div>
                    <span className="font-semibold text-ink">Supplier GSTIN:</span>{" "}
                    <span className="font-mono">{liveQuote.supplierGstin || "Unregistered"}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-ink">Supply &amp; PoS:</span>{" "}
                    {transactionType === "POS_COUNTER"
                      ? "Over the Counter"
                      : transactionType === "DELIVERY"
                        ? "Delivery / Dispatch"
                        : "Export / SEZ"}{" "}
                    &rarr; {liveQuote.placeOfSupplyState || "—"} (
                    {liveQuote.supplyType === "INTER_STATE"
                      ? "Inter-State · IGST"
                      : "Intra-State · CGST+SGST"}
                    )
                  </div>
                </div>
              ) : null}
              {liveQuote?.quoteWarning ? (
                <div className="mb-2 rounded-lg border border-border-strong bg-warning-50 px-2.5 py-1.5 text-[11px] font-medium text-warning">
                  {liveQuote.quoteWarning}
                </div>
              ) : null}
              <div className="flex justify-between">
                <span>{ui("operations.subtotal")}</span>
                <span>
                  {formatDecimal(liveQuote?.valid ? liveQuote.subtotalAmount : subtotalAmount)}
                </span>
              </div>
              {(liveQuote?.valid ? liveQuote.totalDiscount : totalDiscountDisplay) > 0 ? (
                <div className="flex justify-between text-success">
                  <span>{ui("operations.totalDiscounts")}</span>
                  <span>
                    -{formatDecimal(liveQuote?.valid ? liveQuote.totalDiscount : totalDiscountDisplay)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-ink-muted">
                <span>{ui("operations.taxableValue")}</span>
                <span>
                  {formatDecimal(liveQuote?.valid ? liveQuote.taxableValue : taxableAmount)}
                </span>
              </div>
              {liveQuote?.valid ? (
                liveQuote.supplyType === "INTER_STATE" ? (
                  <div className="flex justify-between">
                    <span>IGST</span>
                    <span>{formatDecimal(liveQuote.igstAmount)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span>CGST</span>
                      <span>{formatDecimal(liveQuote.cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SGST</span>
                      <span>{formatDecimal(liveQuote.sgstAmount)}</span>
                    </div>
                  </>
                )
              ) : (
                <div className="flex justify-between">
                  <span>{ui("operations.tax")}</span>
                  <span>{formatDecimal(computedTaxTotal)}</span>
                </div>
              )}
              {(liveQuote?.valid ? liveQuote.redeemDiscount : loyaltyRedeemValue) > 0 ? (
                <div className="flex justify-between text-warning">
                  <span>Loyalty Redemption ({redeemPoints} {ui("operations.loyaltyPoints")})</span>
                  <span>
                    -{formatDecimal(liveQuote?.valid ? liveQuote.redeemDiscount : loyaltyRedeemValue)}
                  </span>
                </div>
              ) : null}
              <div className="mt-2 flex items-center justify-between rounded-xl bg-[#0C2922] px-4 py-3 text-[#FAF9F6]">
                <span className="font-display text-sm font-bold">{ui("operations.grandTotal")}</span>
                <span className="font-display text-xl font-extrabold text-[#CBE88B] tabular-nums">
                  {formatDecimal(liveQuote?.valid ? liveQuote.totalAmount : finalTotal)}
                </span>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => handleCheckout("PENDING")}
                className="min-h-11 rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-ink transition hover:bg-surface-muted active:scale-[0.98] disabled:opacity-50"
              >
                {ui("operations.holdPending")}
              </button>
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => handleCheckout("COMPLETED")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-on-primary shadow-card transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? <Spinner size="xs" /> : null}
                {submitting ? ui("common.processing") : ui("operations.completeSale")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Sales & Invoices Tab */
        <div className="space-y-4">
          <div className="grid gap-3 rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:grid-cols-2">
            <input aria-label="Search Sale #, Invoice #, or Customer..."
              type="search"
              value={salesQuery}
              onChange={(e) => setSalesQuery(e.target.value)}
              placeholder="Search Sale #, Invoice #, or Customer..."
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <select aria-label={ui("operations.allStatuses")}
              value={salesStatusFilter}
              onChange={(e) => setSalesStatusFilter(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="ALL">{ui("operations.allStatuses")}</option>
              <option value="COMPLETED">{ui("operations.completed")}</option>
              <option value="PENDING">{ui("statuses.PENDING")}</option>
              <option value="PARTIALLY_RETURNED">Partially Returned</option>
              <option value="RETURNED">{ui("operations.returned")}</option>
              <option value="CANCELLED">{ui("statuses.CANCELLED")}</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-card)]">
            <div tabIndex={0} className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-muted/60 text-xs font-semibold uppercase text-ink-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">Sale / Invoice</th>
                    <th scope="col" className="px-5 py-3.5">Customer &amp; Branch</th>
                    <th scope="col" className="px-5 py-3.5">Total / Paid</th>
                    <th scope="col" className="px-5 py-3.5">{ui("operations.status")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right">{ui("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {failedReceipt && (
                    <tr><td colSpan={5} className="p-4" role="alert">
                      Unable to load receipt.{" "}
                      <button type="button" className="underline" onClick={() => openSaleReceipt(failedReceipt)}>Retry</button>
                    </td></tr>
                  )}
                  {!loading && !error && sales.length === 0 && (
                    <tr><td colSpan={5} className="p-5 text-center">
                      No matching sales.{" "}
                      {(salesQuery || salesStatusFilter !== "ALL") && (
                        <button type="button" className="underline" onClick={() => { setSalesQuery(""); setSalesStatusFilter("ALL"); }}>Clear filters</button>
                      )}
                    </td></tr>
                  )}
                  {sales.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        <div className="font-bold text-ink">{s.saleNumber}</div>
                        <div className="text-ink-muted">{s.invoiceNumber}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-semibold text-ink">
                          {s.customerName || "Walk-in Customer"}
                        </div>
                        <div className="text-ink-muted">{s.branch?.code}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-bold text-ink">
                          {formatDecimal(Number(s.totalAmount))}
                        </div>
                        <div className="text-ink-muted">
                          {ui("operations.paid")}: {formatDecimal(Number(s.paidAmount))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          tone={
                            s.status === "COMPLETED"
                              ? "success"
                              : s.status === "PENDING"
                                ? "aqua"
                                : "neutral"
                          }
                        >
                          {localStatus(s.status)}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => openSaleReceipt(s.id)}
                            className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-ink"
                          >
                            {ui("operations.receipt")}
                          </button>
                          {s.status === "PENDING" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handlePendingAction(s.id, "COMPLETE")}
                                className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-semibold text-white"
                              >
                                {ui("operations.complete")}
                              </button>
                              {permissions.canRefund ? (
                                <button
                                  type="button"
                                  onClick={() => handlePendingAction(s.id, "CANCEL")}
                                  className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-danger-700"
                                >
                                  {ui("common.cancel")}
                                </button>
                              ) : null}
                            </>
                          ) : null}
                          {["COMPLETED", "PARTIALLY_RETURNED"].includes(s.status) &&
                          permissions.canRefund ? (
                            <button
                              type="button"
                              onClick={() => openReturnModal(s.id)}
                              className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-brand-700"
                            >
                              {ui("operations.return")}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Receipt / GST Tax Invoice Modal */}
      {receiptDetail ? (
        <PosGstInvoiceView
          detail={receiptDetail}
          business={business}
          onClose={() => setReceiptDetail(null)}
        />
      ) : null}

      {/* Return Modal */}
      {returnDetail ? (
        <ModalDialog labelledBy="PosTerminalClient-title-1" onDismiss={() => setReturnDetail(null)} className="vv-dialog max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-elevated)] sm:p-6">
          <h3 className="text-lg font-bold text-ink" id="PosTerminalClient-title-1">
            {ui("operations.return")} · {returnDetail.sale.saleNumber}
          </h3>
          <form onSubmit={handleReturnSubmit} className="mt-4 space-y-3">
            {(returnDetail.items || [])
              .filter((i) => i.quantity - i.quantityReturned > 0)
              .map((i) => {
                const max = i.quantity - i.quantityReturned;
                return (
                  <div key={i.id} className="flex items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-semibold text-ink">{i.product?.name}</div>
                      <div className="text-ink-muted">Returnable: {max}</div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={max}
                      aria-label={`${ui("operations.return")} · ${i.product?.name || i.id}`}
                      value={returnQtyMap[i.id] ?? 0}
                      onChange={(e) =>
                        setReturnQtyMap({
                          ...returnQtyMap,
                          [i.id]: Number(e.target.value) || 0,
                        })
                      }
                      className="w-24 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                  </div>
                );
              })}
            <select
              aria-label={ui("operations.refund")}
              value={returnMethod}
              onChange={(e) => setReturnMethod(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="CASH">{ui("operations.cash")} · {ui("operations.refund")}</option>
              <option value="UPI">UPI · {ui("operations.refund")}</option>
              <option value="CARD">{ui("operations.card")} · {ui("operations.refund")}</option>
              <option value="OTHER">Store Credit / Other</option>
            </select>
            <input aria-label={ui("operations.returnReason")}
              type="text"
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder={ui("operations.returnReason")}
              className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setReturnDetail(null)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-ink-muted"
              >
                {ui("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {ui("operations.restoreReturn")}
              </button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
      <PosReservationVerifyModal
        open={verifyResvOpen}
        onClose={() => setVerifyResvOpen(false)}
        onSaleCompleted={() => {
          loadPosData?.("", "ALL");
        }}
      />
      {qrScannerOpen ? (
        <PosQrScannerModal
          open={qrScannerOpen}
          onClose={() => setQrScannerOpen(false)}
          branchId={selectedBranchId}
          branchName={selectedBranch?.name || ""}
          onProductResolved={handleQrProductResolved}
        />
      ) : null}
    </div>
  );
}
