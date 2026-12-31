import crypto from "node:crypto";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { calculateServerBilling } from "@/lib/billing/billingService";
import { issueGstNote } from "@/lib/gst/gst-compliance-service";
import {
  applySaleLoyaltyTransactions,
  findOfferByCode,
  getLoyaltyConfigForBusiness,
  listOffersForBusiness,
} from "@/lib/loyalty/service";
import { emitBusinessNotifications } from "@/lib/notifications/service";

export const SALE_PAYMENT_METHODS = [
  "CASH",
  "UPI",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "CARD",
  "BANK_TRANSFER",
  "CREDIT",
  "OTHER",
];

const globalForPos = globalThis;
if (!globalForPos.__vvPosLocks) {
  globalForPos.__vvPosLocks = new Map();
}
const posLocks = globalForPos.__vvPosLocks;

async function withPosLock(key, fn) {
  const prev = posLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((r) => {
    release = r;
  });
  const chained = prev.then(() => current);
  posLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (posLocks.get(key) === chained) {
      posLocks.delete(key);
    }
  }
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const Q_POS_BOOTSTRAP = `
  query GetPosBootstrapData($businessId: UUID!) {
    saleOrders(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      branchId
      customerId
      customerName
      saleNumber
      invoiceNumber
      status
      paymentStatus
      subtotalAmount
      discountAmount
      taxableAmount
      taxAmount
      cgstAmount
      sgstAmount
      igstAmount
      totalAmount
      paidAmount
      refundedAmount
      supplierGstin
      supplierState
      placeOfSupplyState
      supplyType
      transactionType
      fulfillmentStatus
      deliveryState
      notes
      soldAt
      createdAt
      branch {
        id
        code
        name
      }
      cashier {
        id
        fullName
      }
    }
    business(id: $businessId) {
      id
      name
      email
      phone
      addressLine1
      city
      state
      postalCode
      logoUrl
      currency
      taxIdentifier
      gstRegistrationType
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      addressLine1
      city
      state
      postalCode
      phone
      gstRegistrationId
      isActive
    }
    gstRegistrations(where: { businessId: { eq: $businessId } }) {
      id
      gstin
      registrationType
      state
      isDefault
      isActive
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      categoryId
      category {
        id
        name
      }
      name
      sku
      barcode
      unit
      productType
      sellingPrice
      taxRate
      taxInclusive
      hsnCode
      taxClassification
      imageUrl
      isActive
    }
    inventoryItems(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      productId
      quantityOnHand
      reservedQuantity
    }
    customers(where: { businessId: { eq: $businessId } }) {
      id
      branchId
      fullName
      phone
      addressLine1
      city
      state
      postalCode
      segment
      loyaltyTier
      loyaltyPoints
      isActive
    }
  }
`;

const Q_GET_SALE_DETAIL = `
  query GetSaleDetail($id: UUID!) {
    saleOrder(id: $id) {
      id
      businessId
      branchId
      customerId
      cashierUserId
      saleNumber
      invoiceNumber
      idempotencyKey
      customerName
      status
      paymentStatus
      subtotalAmount
      discountAmount
      taxableAmount
      taxAmount
      cgstAmount
      sgstAmount
      igstAmount
      totalAmount
      paidAmount
      refundedAmount
      supplierGstin
      supplierState
      placeOfSupplyState
      supplyType
      transactionType
      fulfillmentStatus
      deliveryState
      invoiceSnapshotJson
      notes
      soldAt
      createdAt
      updatedAt
      branch {
        id
        code
        name
        addressLine1
        city
        state
        postalCode
        phone
      }
      customer {
        id
        fullName
        phone
        email
        addressLine1
        city
        state
        postalCode
        totalOrders
        totalSpent
      }
      cashier {
        id
        fullName
      }
    }
    saleItems(where: { saleOrderId: { eq: $id } }) {
      id
      saleOrderId
      productId
      quantity
      quantityReturned
      unitPrice
      discountAmount
      hsnCode
      taxClassification
      taxableValue
      taxRate
      taxInclusive
      cgstRate
      sgstRate
      igstRate
      cgstAmount
      sgstAmount
      igstAmount
      taxAmount
      lineTotal
      product {
        id
        name
        sku
        unit
      }
    }
    salePayments(where: { saleOrderId: { eq: $id } }) {
      id
      amount
      paymentMethod
      referenceNumber
      paidAt
    }
    saleReturns(where: { saleOrderId: { eq: $id } }) {
      id
      idempotencyKey
      refundAmount
      refundMethod
      refundStatus
      reason
      itemsJson
      returnedAt
      processedBy {
        id
        fullName
      }
    }
  }
`;

const Q_FIND_SALE_BY_KEY = `
  query FindSaleByKey($businessId: UUID!, $idempotencyKey: String!) {
    saleOrders(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { idempotencyKey: { eq: $idempotencyKey } }
        ]
      }
      limit: 1
    ) {
      id
      saleNumber
    }
  }
`;

const Q_FIND_RETURN_BY_KEY = `
  query FindReturnByKey($saleOrderId: UUID!, $idempotencyKey: String!) {
    saleReturns(
      where: {
        _and: [
          { saleOrderId: { eq: $saleOrderId } },
          { idempotencyKey: { eq: $idempotencyKey } }
        ]
      }
      limit: 1
    ) {
      id
    }
  }
`;

const Q_VERIFY_SALE_CONTEXT = `
  query VerifySaleContext($businessId: UUID!, $branchId: UUID!) {
    business(id: $businessId) {
      id
      name
      email
      phone
      addressLine1
      city
      state
      postalCode
      logoUrl
      currency
      taxIdentifier
      gstRegistrationType
    }
    branch(id: $branchId) {
      id
      businessId
      code
      name
      addressLine1
      city
      state
      postalCode
      phone
      gstRegistrationId
    }
    gstRegistrations(where: { businessId: { eq: $businessId } }) {
      id
      gstin
      registrationType
      state
      isDefault
      isActive
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      branchId
      categoryId
      name
      sku
      sellingPrice
      taxRate
      taxInclusive
      hsnCode
      taxClassification
      isActive
    }
  }
`;

const Q_GET_CUSTOMER = `
  query GetCustomerForSale($id: UUID!) {
    customer(id: $id) {
      id
      businessId
      fullName
      phone
      email
      addressLine1
      city
      state
      postalCode
      segment
      loyaltyTier
      totalOrders
      totalSpent
      loyaltyPoints
      isActive
    }
  }
`;

const Q_FIND_INVENTORY_ITEM = `
  query FindInvForSale($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
    inventoryItems(
      where: {
        _and: [
          { businessId: { eq: $businessId } },
          { branchId: { eq: $branchId } },
          { productId: { eq: $productId } }
        ]
      }
      limit: 1
    ) {
      id
      quantityOnHand
      reservedQuantity
    }
  }
`;

const M_CREATE_SALE_ORDER = `
  mutation CreateSaleOrder(
    $id: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $customerId: UUID
    $cashierUserId: UUID
    $saleNumber: String!
    $invoiceNumber: String!
    $idempotencyKey: String!
    $customerName: String
    $status: String!
    $paymentStatus: String!
    $subtotalAmount: Float!
    $discountAmount: Float!
    $taxableAmount: Float!
    $taxAmount: Float!
    $cgstAmount: Float!
    $sgstAmount: Float!
    $igstAmount: Float!
    $totalAmount: Float!
    $paidAmount: Float!
    $supplierGstin: String
    $supplierState: String
    $placeOfSupplyState: String
    $supplyType: String!
    $transactionType: String!
    $deliveryState: String
    $invoiceSnapshotJson: String
    $notes: String
  ) {
    saleOrder_insert(
      data: {
        id: $id
        businessId: $businessId
        branchId: $branchId
        customerId: $customerId
        cashierUserId: $cashierUserId
        saleNumber: $saleNumber
        invoiceNumber: $invoiceNumber
        idempotencyKey: $idempotencyKey
        customerName: $customerName
        status: $status
        paymentStatus: $paymentStatus
        subtotalAmount: $subtotalAmount
        discountAmount: $discountAmount
        taxableAmount: $taxableAmount
        taxAmount: $taxAmount
        cgstAmount: $cgstAmount
        sgstAmount: $sgstAmount
        igstAmount: $igstAmount
        totalAmount: $totalAmount
        paidAmount: $paidAmount
        refundedAmount: 0
        supplierGstin: $supplierGstin
        supplierState: $supplierState
        placeOfSupplyState: $placeOfSupplyState
        supplyType: $supplyType
        transactionType: $transactionType
        deliveryState: $deliveryState
        invoiceSnapshotJson: $invoiceSnapshotJson
        notes: $notes
      }
    )
  }
`;

const M_CREATE_SALE_ITEM = `
  mutation CreateSaleItem(
    $businessId: UUID!
    $saleOrderId: UUID!
    $productId: UUID!
    $quantity: Int!
    $unitPrice: Float!
    $discountAmount: Float!
    $hsnCode: String
    $taxClassification: String!
    $taxableValue: Float!
    $taxRate: Float!
    $taxInclusive: Boolean!
    $cgstRate: Float!
    $sgstRate: Float!
    $igstRate: Float!
    $cgstAmount: Float!
    $sgstAmount: Float!
    $igstAmount: Float!
    $taxAmount: Float!
    $lineTotal: Float!
  ) {
    saleItem_insert(
      data: {
        businessId: $businessId
        saleOrderId: $saleOrderId
        productId: $productId
        quantity: $quantity
        quantityReturned: 0
        unitPrice: $unitPrice
        discountAmount: $discountAmount
        hsnCode: $hsnCode
        taxClassification: $taxClassification
        taxableValue: $taxableValue
        taxRate: $taxRate
        taxInclusive: $taxInclusive
        cgstRate: $cgstRate
        sgstRate: $sgstRate
        igstRate: $igstRate
        cgstAmount: $cgstAmount
        sgstAmount: $sgstAmount
        igstAmount: $igstAmount
        taxAmount: $taxAmount
        lineTotal: $lineTotal
      }
    )
  }
`;

const M_CREATE_SALE_PAYMENT = `
  mutation CreateSalePayment(
    $businessId: UUID!
    $saleOrderId: UUID!
    $recordedByUserId: UUID
    $amount: Float!
    $paymentMethod: String!
    $referenceNumber: String
  ) {
    salePayment_insert(
      data: {
        businessId: $businessId
        saleOrderId: $saleOrderId
        recordedByUserId: $recordedByUserId
        amount: $amount
        paymentMethod: $paymentMethod
        referenceNumber: $referenceNumber
      }
    )
  }
`;

const M_DEDUCT_STOCK_AND_LOG = `
  mutation DeductStockAndLog(
    $inventoryItemId: UUID!
    $quantityOnHand: Int!
    $reservedQuantity: Int!
    $updatedAt: Timestamp!
    $businessId: UUID!
    $branchId: UUID!
    $productId: UUID!
    $userId: UUID
    $movementType: String!
    $quantityChange: Int!
    $quantityBefore: Int!
    $quantityAfter: Int!
    $reason: String
    $referenceId: UUID
  ) {
    inventoryItem_update(
      id: $inventoryItemId
      data: {
        quantityOnHand: $quantityOnHand
        reservedQuantity: $reservedQuantity
        updatedAt: $updatedAt
      }
    )
    stockMovement_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        productId: $productId
        userId: $userId
        movementType: $movementType
        quantityChange: $quantityChange
        quantityBefore: $quantityBefore
        quantityAfter: $quantityAfter
        reason: $reason
        referenceId: $referenceId
      }
    )
  }
`;

const M_RESERVE_STOCK = `
  mutation ReserveStockForPendingSale($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!) {
    inventoryItem_update(
      id: $id
      data: {
        reservedQuantity: $reservedQuantity
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_UPDATE_CUSTOMER_STATS = `
  mutation UpdateCustomerSaleStats(
    $id: UUID!
    $totalOrders: Int!
    $totalSpent: Float!
    $lastPurchaseAt: Timestamp!
    $updatedAt: Timestamp!
  ) {
    customer_update(
      id: $id
      data: {
        totalOrders: $totalOrders
        totalSpent: $totalSpent
        lastPurchaseAt: $lastPurchaseAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_UPDATE_SALE_STATUS = `
  mutation UpdateSaleStatus(
    $id: UUID!
    $status: String!
    $paymentStatus: String!
    $paidAmount: Float!
    $updatedAt: Timestamp!
  ) {
    saleOrder_update(
      id: $id
      data: {
        status: $status
        paymentStatus: $paymentStatus
        paidAmount: $paidAmount
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_PROCESS_RETURN = `
  mutation ProcessSaleReturn(
    $returnId: UUID!
    $businessId: UUID!
    $saleOrderId: UUID!
    $processedByUserId: UUID
    $idempotencyKey: String!
    $refundAmount: Float!
    $refundMethod: String!
    $reason: String
    $itemsJson: String!
    $newRefundedAmount: Float!
    $newStatus: String!
    $newPaymentStatus: String!
    $updatedAt: Timestamp!
  ) {
    saleReturn_insert(
      data: {
        id: $returnId
        businessId: $businessId
        saleOrderId: $saleOrderId
        processedByUserId: $processedByUserId
        idempotencyKey: $idempotencyKey
        refundAmount: $refundAmount
        refundMethod: $refundMethod
        refundStatus: "RECORDED"
        reason: $reason
        itemsJson: $itemsJson
      }
    )
    saleOrder_update(
      id: $saleOrderId
      data: {
        refundedAmount: $newRefundedAmount
        status: $newStatus
        paymentStatus: $newPaymentStatus
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_RESTORE_ITEM_AND_LOG = `
  mutation RestoreItemAndLog(
    $saleItemId: UUID!
    $quantityReturned: Int!
    $inventoryItemId: UUID!
    $quantityOnHand: Int!
    $updatedAt: Timestamp!
    $businessId: UUID!
    $branchId: UUID!
    $productId: UUID!
    $userId: UUID
    $quantityChange: Int!
    $quantityBefore: Int!
    $quantityAfter: Int!
    $reason: String
    $referenceId: UUID
  ) {
    saleItem_update(
      id: $saleItemId
      data: {
        quantityReturned: $quantityReturned
      }
    )
    inventoryItem_update(
      id: $inventoryItemId
      data: {
        quantityOnHand: $quantityOnHand
        updatedAt: $updatedAt
      }
    )
    stockMovement_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        productId: $productId
        userId: $userId
        movementType: "SALE_RETURN"
        quantityChange: $quantityChange
        quantityBefore: $quantityBefore
        quantityAfter: $quantityAfter
        reason: $reason
        referenceId: $referenceId
      }
    )
  }
`;

export function getPosPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canSell = hasPermission(perms, "pos:write");
  const canRefund =
    hasPermission(perms, "pos:refund") ||
    role === USER_ROLES.BUSINESS_OWNER ||
    role === USER_ROLES.BUSINESS_ADMIN ||
    role === USER_ROLES.BRANCH_MANAGER;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;

  return { canSell, canRefund, isBusinessWide };
}

export function canAccessSaleForSession(session, sale) {
  if (!session?.authenticated || !session?.business?.id || !sale) return false;
  const perms = getPosPermissionsForSession(session);
  if (!perms.canSell) return false;
  if (sale.businessId !== session.business.id) return false;
  if (perms.isBusinessWide) return true;
  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  return allowed.has(sale.branchId);
}

export function validateSaleCreatePayload(body) {
  const allowed = new Set([
    "branchId",
    "customerId",
    "idempotencyKey",
    "orderDiscount",
    "offerCodes",
    "redeemPoints",
    "paymentMethod",
    "payments",
    "allowPartial",
    "amountPaid",
    "managerApproval",
    "managerApprovalReason",
    "referenceNumber",
    "notes",
    "status",
    "transactionType",
    "deliveryState",
    "deliveryAddress",
    "billToName",
    "billToState",
    "placeOfSupplyState",
    "exportDocType",
    "exportDocNumber",
    "items",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid sale payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in sale payload." };
  }

  const branchId = String(body.branchId || "").trim();
  if (!isValidUuid(branchId)) {
    return { valid: false, message: "Valid branchId is required." };
  }

  const customerId = body.customerId ? String(body.customerId).trim() : null;
  if (customerId && !isValidUuid(customerId)) {
    return { valid: false, message: "Invalid customerId format." };
  }

  const idempotencyKey =
    String(body.idempotencyKey || "").trim() || crypto.randomUUID();
  if (idempotencyKey.length > 80) {
    return { valid: false, message: "idempotencyKey cannot exceed 80 characters." };
  }

  const status = String(body.status || "COMPLETED").trim().toUpperCase();
  if (!["COMPLETED", "PENDING"].includes(status)) {
    return { valid: false, message: "Sale status must be COMPLETED or PENDING." };
  }

  const orderDiscount = round2(Number(body.orderDiscount ?? 0));
  if (!Number.isFinite(orderDiscount) || orderDiscount < 0) {
    return { valid: false, message: "Order discount must be non-negative." };
  }

  const paymentMethod = String(body.paymentMethod || "CASH").trim().toUpperCase();
  const hasSplitPayments = Array.isArray(body.payments) && body.payments.length > 0;
  let payments = [];
  if (hasSplitPayments) {
    for (const p of body.payments) {
      const m = String(p?.method || p?.paymentMethod || "").trim().toUpperCase();
      if (!SALE_PAYMENT_METHODS.includes(m) || m === "CREDIT") {
        return { valid: false, message: "Each split payment requires a valid payment method." };
      }
      const amt = round2(Number(p?.amount ?? 0));
      if (!Number.isFinite(amt) || amt <= 0) {
        return { valid: false, message: "Each split payment amount must be greater than zero." };
      }
      const ref = p?.referenceNumber ? String(p.referenceNumber).trim().slice(0, 80) : null;
      const intentId = p?.intentId ? String(p.intentId).trim().slice(0, 64) : null;
      payments.push({ method: m, amount: amt, referenceNumber: ref, intentId });
    }
  } else if (status === "COMPLETED" && !SALE_PAYMENT_METHODS.includes(paymentMethod)) {
    return { valid: false, message: "Select a valid payment method." };
  }
  const allowPartial = Boolean(body.allowPartial);

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { valid: false, message: "Cart must contain at least one item." };
  }

  const mergedByProduct = new Map();
  for (const item of body.items) {
    const productId = String(item?.productId || "").trim();
    if (!isValidUuid(productId)) {
      return { valid: false, message: "Each cart item requires a valid productId." };
    }
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { valid: false, message: "Item quantity must be a positive integer." };
    }
    const discountAmount = round2(Number(item?.discountAmount ?? 0));
    if (!Number.isFinite(discountAmount) || discountAmount < 0) {
      return { valid: false, message: "Item discount must be non-negative." };
    }
    const prev = mergedByProduct.get(productId);
    if (prev) {
      prev.quantity += quantity;
      prev.discountAmount = round2(prev.discountAmount + discountAmount);
    } else {
      mergedByProduct.set(productId, { productId, quantity, discountAmount });
    }
  }

  const amountPaid =
    body.amountPaid !== undefined && body.amountPaid !== null && body.amountPaid !== ""
      ? round2(Number(body.amountPaid))
      : null;
  if (amountPaid !== null && (!Number.isFinite(amountPaid) || amountPaid < 0)) {
    return { valid: false, message: "amountPaid must be non-negative." };
  }

  const referenceNumber = body.referenceNumber
    ? String(body.referenceNumber).trim().slice(0, 80)
    : null;
  const notes = body.notes ? String(body.notes).trim().slice(0, 255) : null;

  let offerCodes = [];
  if (body.offerCodes !== undefined && body.offerCodes !== null) {
    if (!Array.isArray(body.offerCodes)) {
      return { valid: false, message: "offerCodes must be an array of offer codes." };
    }
    const seenCodes = new Set();
    for (const rawCode of body.offerCodes) {
      const code = String(rawCode || "").trim().toUpperCase();
      if (!code) {
        return { valid: false, message: "Offer code cannot be empty." };
      }
      if (seenCodes.has(code)) {
        return { valid: false, message: "Duplicate offer codes are not allowed." };
      }
      seenCodes.add(code);
      offerCodes.push(code);
    }
  }

  const redeemPoints = Number(body.redeemPoints ?? 0);
  if (!Number.isInteger(redeemPoints) || redeemPoints < 0) {
    return { valid: false, message: "redeemPoints must be a non-negative integer." };
  }

  return {
    valid: true,
    data: {
      branchId,
      customerId,
      idempotencyKey,
      status,
      orderDiscount,
      offerCodes,
      redeemPoints,
      paymentMethod,
      payments,
      allowPartial,
      amountPaid,
      managerApproval: Boolean(body.managerApproval),
      managerApprovalReason: body.managerApprovalReason
        ? String(body.managerApprovalReason).trim().slice(0, 200)
        : "",
      referenceNumber,
      notes,
      transactionType: body.transactionType
        ? String(body.transactionType).trim().toUpperCase()
        : "POS_COUNTER",
      deliveryState: body.deliveryState ? String(body.deliveryState).trim().slice(0, 100) : null,
      deliveryAddress: body.deliveryAddress
        ? String(body.deliveryAddress).trim().slice(0, 300)
        : null,
      billToName: body.billToName ? String(body.billToName).trim().slice(0, 140) : null,
      billToState: body.billToState ? String(body.billToState).trim().slice(0, 100) : null,
      placeOfSupplyState: body.placeOfSupplyState
        ? String(body.placeOfSupplyState).trim().slice(0, 100)
        : null,
      exportDocType: body.exportDocType
        ? String(body.exportDocType).trim().toUpperCase()
        : "LUT_BOND",
      exportDocNumber: body.exportDocNumber
        ? String(body.exportDocNumber).trim().slice(0, 80)
        : null,
      items: Array.from(mergedByProduct.values()),
    },
  };
}

export async function listPosBootstrapAndSales(businessId, options = {}) {
  const [data, offersData, loyaltyConfig] = await Promise.all([
    executeAdminGraphql(Q_POS_BOOTSTRAP, { businessId }),
    listOffersForBusiness(businessId, { status: "ACTIVE" }),
    getLoyaltyConfigForBusiness(businessId),
  ]);
  const nowMs = Date.now();
  const activeOffers = (offersData?.offers || []).filter((offer) => {
    const startMs = new Date(offer.startsAt).getTime();
    const endMs = new Date(offer.endsAt).getTime();
    return offer.isActive && startMs <= nowMs && endMs >= nowMs;
  });
  let sales = data?.saleOrders || [];
  const branches = data?.branches || [];
  const products = (data?.products || []).filter((p) => p.isActive);
  const inventoryItems = data?.inventoryItems || [];
  const customers = (data?.customers || []).filter((c) => c.isActive);

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    sales = sales.filter((s) => allowed.has(s.branchId));
  }

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    sales = sales.filter((s) =>
      [s.saleNumber, s.invoiceNumber, s.customerName, s.branch?.code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const status = String(options.status || "ALL").trim().toUpperCase();
  if (status && status !== "ALL") {
    sales = sales.filter((s) => s.status === status);
  }

  sales.sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)));

  const stockByBranchProduct = {};
  for (const inv of inventoryItems) {
    const avail = Math.max(0, Number(inv.quantityOnHand || 0) - Number(inv.reservedQuantity || 0));
    stockByBranchProduct[`${inv.branchId}:${inv.productId}`] = avail;
  }

  const gstMap = new Map(
    (data?.gstRegistrations || []).map((g) => [g.id, g])
  );
  const enrichedBranches = branches.map((b) => ({
    ...b,
    gstRegistration: b.gstRegistrationId ? gstMap.get(b.gstRegistrationId) || null : null,
  }));

  return {
    business: data?.business || null,
    gstRegistrations: data?.gstRegistrations || [],
    sales,
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? enrichedBranches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : enrichedBranches,
    products,
    stockByBranchProduct,
    customers,
    offers: activeOffers,
    loyaltyConfig,
  };
}

export async function getSaleOrderDetail(id) {
  const data = await executeAdminGraphql(Q_GET_SALE_DETAIL, { id });
  if (!data?.saleOrder) return null;
  let invoiceSnapshot = null;
  if (data.saleOrder.invoiceSnapshotJson) {
    try {
      invoiceSnapshot = JSON.parse(data.saleOrder.invoiceSnapshotJson);
    } catch {
      invoiceSnapshot = null;
    }
  }
  return {
    sale: {
      ...data.saleOrder,
      invoiceSnapshot,
    },
    items: data.saleItems || [],
    payments: data.salePayments || [],
    returns: (data.saleReturns || []).map((r) => ({
      ...r,
      items: (() => {
        try {
          return JSON.parse(r.itemsJson);
        } catch {
          return [];
        }
      })(),
    })),
  };
}

export async function getPosInvoiceBusinessProfile(businessId) {
  const data = await executeAdminGraphql(
    `query GetPosInvoiceBusinessProfile($id: UUID!) {
      business(id: $id) {
        id
        name
        email
        phone
        addressLine1
        city
        state
        postalCode
        logoUrl
        currency
        taxIdentifier
      }
    }`,
    { id: businessId }
  );
  return data?.business || null;
}

async function prepareSaleBillingContext(session, input, businessId) {
  const ctx = await executeAdminGraphql(Q_VERIFY_SALE_CONTEXT, {
    businessId,
    branchId: input.branchId,
  });
  if (!ctx?.branch || ctx.branch.businessId !== businessId) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Branch does not belong to this business.",
    };
  }

  let customer = null;
  if (input.customerId) {
    const custData = await executeAdminGraphql(Q_GET_CUSTOMER, { id: input.customerId });
    customer = custData?.customer || null;
    if (!customer || customer.businessId !== businessId) {
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message: "Customer does not belong to this business.",
      };
    }
  }

  const productMap = new Map((ctx.products || []).map((p) => [p.id, p]));

  const seenRequestCodes = new Set();
  const uniqueOfferCodes = [];
  for (const rawCode of input.offerCodes || []) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) continue;
    if (seenRequestCodes.has(code)) {
      return {
        ok: false,
        status: 422,
        code: "DUPLICATE_OFFER",
        message: `Offer code "${code}" cannot be applied more than once.`,
      };
    }
    seenRequestCodes.add(code);
    uniqueOfferCodes.push(code);
  }

  const fetchedOffers = [];
  for (const code of uniqueOfferCodes) {
    const offer = await findOfferByCode(businessId, code);
    if (!offer) {
      return {
        ok: false,
        status: 422,
        code: "INVALID_OFFER",
        message: `Offer code ${code} was not found.`,
      };
    }
    fetchedOffers.push(offer);
  }

  let loyaltyConfig = null;
  if (input.redeemPoints > 0 || (customer && input.status === "COMPLETED")) {
    loyaltyConfig = await getLoyaltyConfigForBusiness(businessId);
  }

  const canOverrideDiscounts = hasPermission(
    session.user?.permissions || [],
    "pos:write"
  );
  const billingResult = calculateServerBilling({
    items: input.items,
    productMap,
    orderDiscount: input.orderDiscount,
    offers: fetchedOffers,
    customer,
    business: ctx.business || null,
    branch: ctx.branch || null,
    gstRegistrations: ctx.gstRegistrations || [],
    transactionType: input.transactionType || "POS_COUNTER",
    deliveryState: input.deliveryState,
    billToState: input.billToState,
    placeOfSupplyState: input.placeOfSupplyState,
    exportDocType: input.exportDocType || "LUT_BOND",
    exportDocNumber: input.exportDocNumber || null,
    redeemPoints: input.redeemPoints,
    loyaltyConfig,
    canOverrideDiscounts,
  });

  if (!billingResult.valid) {
    return {
      ok: false,
      status: billingResult.code === "FORBIDDEN" ? 403 : 422,
      code: billingResult.code || "VALIDATION_ERROR",
      message: billingResult.message,
    };
  }

  return {
    ok: true,
    ctx,
    customer,
    loyaltyConfig,
    billingResult,
  };
}

export async function calculatePosQuote(session, input) {
  const businessId = session.business.id;
  const prep = await prepareSaleBillingContext(session, input, businessId);
  if (!prep.ok) return prep;
  return {
    ok: true,
    quote: prep.billingResult,
  };
}

export async function createSaleOrder(session, input) {
  if (input.transactionType === "EXPORT" && !input.exportDocNumber) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message:
        "Export / SEZ supplies require a valid LUT/Bond or Shipping Bill / SEZ endorsement reference.",
    };
  }
  const businessId = session.business.id;
  const dup = await executeAdminGraphql(Q_FIND_SALE_BY_KEY, {
    businessId,
    idempotencyKey: input.idempotencyKey,
  });
  if (dup?.saleOrders?.length > 0) {
    return {
      ok: false,
      status: 409,
      code: "DUPLICATE_SALE",
      message: "This sale has already been submitted.",
    };
  }

  const prep = await prepareSaleBillingContext(session, input, businessId);
  if (!prep.ok) return prep;

  const { customer, loyaltyConfig, billingResult } = prep;

  const subtotalAmount = billingResult.subtotalAmount;
  const appliedOfferCodes = billingResult.appliedOfferCodes;
  const taxAmount = billingResult.taxAmount;
  const redeemDiscount = billingResult.redeemDiscount;
  const totalDiscount = billingResult.totalDiscount;
  const totalAmount = billingResult.totalAmount;
  const gstSummary = billingResult.gstSummary;
  const computedLines = billingResult.lines.map((line) => ({
    ...line,
    netAfterLineDisc: line.taxableValue,
  }));

  const isCreditSale = input.status === "COMPLETED" && !input.payments?.length && input.paymentMethod === "CREDIT";
  const hasSplitPayments = input.status === "COMPLETED" && Array.isArray(input.payments) && input.payments.length > 0;

  let resolvedPayments = [];
  if (hasSplitPayments) {
    const { getPaymentIntentById } = await import("@/lib/payments/merchant/intentService");
    for (const p of input.payments) {
      let refNo = p.referenceNumber || null;
      if (p.intentId) {
        const intent = await getPaymentIntentById(p.intentId);
        if (!intent || intent.businessId !== businessId) {
          return {
            ok: false,
            status: 422,
            code: "INVALID_PAYMENT_INTENT",
            message: "Referenced payment intent does not exist for this business.",
          };
        }
        if (intent.state !== "SUCCESS") {
          return {
            ok: false,
            status: 422,
            code: "PAYMENT_NOT_VERIFIED",
            message: `Payment intent ${intent.txnRef} is not yet verified (status: ${intent.state}).`,
          };
        }
        if (Math.abs(Number(intent.amount) - Number(p.amount)) > 0.01) {
          return {
            ok: false,
            status: 422,
            code: "PAYMENT_AMOUNT_MISMATCH",
            message: `Payment amount (${p.amount}) does not match verified intent amount (${intent.amount}).`,
          };
        }
        refNo = refNo || intent.providerPaymentId || intent.txnRef;
      }
      resolvedPayments.push({
        method: p.method,
        amount: round2(p.amount),
        referenceNumber: refNo,
      });
    }
  }

  const splitTotal = hasSplitPayments
    ? round2(resolvedPayments.reduce((sum, p) => sum + p.amount, 0))
    : 0;

  if (hasSplitPayments && splitTotal > totalAmount + 0.01) {
    return {
      ok: false,
      status: 422,
      code: "OVERPAYMENT_NOT_ALLOWED",
      message: `Split payments (${splitTotal.toFixed(2)}) exceed bill total (${totalAmount.toFixed(2)}).`,
    };
  }

  const paidAmount =
    input.status === "COMPLETED"
      ? hasSplitPayments
        ? Math.min(splitTotal, totalAmount)
        : isCreditSale
        ? Math.min(Math.max(0, Number(input.amountPaid ?? 0)), totalAmount)
        : input.amountPaid !== null
        ? Math.min(input.amountPaid, totalAmount)
        : totalAmount
      : 0;
  const creditAmount = isCreditSale ? round2(Math.max(0, totalAmount - paidAmount)) : 0;

  if (!isCreditSale && !input.allowPartial && input.status === "COMPLETED") {
    if (hasSplitPayments && splitTotal + 0.01 < totalAmount) {
      return {
        ok: false,
        status: 422,
        code: "INSUFFICIENT_PAYMENT",
        message: `Total split payments (${splitTotal.toFixed(2)}) are less than bill total (${totalAmount.toFixed(2)}). Enable Partial Payment to leave a balance.`,
      };
    }
    if (!hasSplitPayments && input.amountPaid !== null && input.amountPaid < totalAmount) {
      return {
        ok: false,
        status: 422,
        code: "INSUFFICIENT_PAYMENT",
        message: `Amount paid (${input.amountPaid.toFixed(2)}) is less than total (${totalAmount.toFixed(2)}).`,
      };
    }
  }

  let creditValidation = null;
  if (isCreditSale && creditAmount > 0) {
    const { validatePosCreditSale } = await import("@/lib/khata/service");
    creditValidation = await validatePosCreditSale({
      session,
      customer,
      creditAmount,
      managerApproval: input.managerApproval,
      managerApprovalReason: input.managerApprovalReason,
    });
    if (!creditValidation.ok) return creditValidation;
  }

  const lockKeys = computedLines
    .map((l) => `${businessId}:${input.branchId}:${l.productId}`)
    .sort();

  const runUnderLocks = async (idx) => {
    if (idx >= lockKeys.length) {
      const invRecords = [];
      for (const line of computedLines) {
        const found = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
          businessId,
          branchId: input.branchId,
          productId: line.productId,
        });
        const inv = found?.inventoryItems?.[0] || null;
        const onHand = inv ? Number(inv.quantityOnHand || 0) : 0;
        const reserved = inv ? Number(inv.reservedQuantity || 0) : 0;
        const available = onHand - reserved;
        if (!inv || available < line.quantity) {
          return {
            ok: false,
            status: 422,
            code: "INSUFFICIENT_STOCK",
            message: `Insufficient stock for ${line.productName}. Available: ${available}, requested: ${line.quantity}.`,
          };
        }
        invRecords.push({ line, inv, onHand, reserved });
      }

      const saleId = crypto.randomUUID();
      const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
      const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const saleNumber = `SAL-${dateCode}-${rand}`;
      const invoiceNumber = `INV-${dateCode}-${rand}`;
      const now = new Date().toISOString();

      const invoiceSnapshot = {
        capturedAt: now,
        seller: {
          name: prep.ctx?.business?.name || null,
          email: prep.ctx?.business?.email || null,
          phone: prep.ctx?.business?.phone || null,
          addressLine1: prep.ctx?.business?.addressLine1 || null,
          city: prep.ctx?.business?.city || null,
          state: prep.ctx?.business?.state || null,
          postalCode: prep.ctx?.business?.postalCode || null,
          logoUrl: prep.ctx?.business?.logoUrl || null,
          currency: prep.ctx?.business?.currency || "INR",
          taxIdentifier: prep.ctx?.business?.taxIdentifier || null,
        },
        buyer: {
          name: input.billToName || customer?.fullName || "Walk-in Customer",
          phone: customer?.phone || null,
          email: customer?.email || null,
          addressLine1: customer?.addressLine1 || null,
          city: customer?.city || null,
          state: customer?.state || null,
          postalCode: customer?.postalCode || null,
        },
        branchAddressLine1: prep.ctx?.branch?.addressLine1 || null,
        branchCity: prep.ctx?.branch?.city || null,
        branchState: prep.ctx?.branch?.state || null,
        branchPostalCode: prep.ctx?.branch?.postalCode || null,
        branchPhone: prep.ctx?.branch?.phone || null,
        supplierGstin: billingResult.supplierGstin,
        supplierState: billingResult.supplierState,
        supplierRegistrationType: billingResult.supplierRegistrationType,
        branchCode: prep.ctx?.branch?.code || null,
        branchName: prep.ctx?.branch?.name || null,
        placeOfSupplyState: billingResult.placeOfSupplyState,
        supplyType: billingResult.supplyType,
        transactionType: input.transactionType || "POS_COUNTER",
        ruleApplied: billingResult.ruleApplied,
        billToName: input.billToName || null,
        billToState: input.billToState || null,
        deliveryState: input.deliveryState || null,
        deliveryAddress: input.deliveryAddress || null,
        exportDocType: billingResult.exportDocType || null,
        exportDocNumber: billingResult.exportDocNumber || null,
        taxableAmount: billingResult.taxableValue,
        cgstAmount: billingResult.cgstAmount,
        sgstAmount: billingResult.sgstAmount,
        igstAmount: billingResult.igstAmount,
        exemptAmount: billingResult.exemptAmount,
        zeroRatedAmount: billingResult.zeroRatedAmount,
        nonGstAmount: billingResult.nonGstAmount,
        appliedOffers: billingResult.appliedOffers,
        hsnSummary: billingResult.hsnSummary,
      };

      await executeAdminGraphql(M_CREATE_SALE_ORDER, {
        id: saleId,
        businessId,
        branchId: input.branchId,
        customerId: input.customerId,
        cashierUserId: session.user.id,
        saleNumber,
        invoiceNumber,
        idempotencyKey: input.idempotencyKey,
        customerName: customer ? customer.fullName : "Walk-in Customer",
        status: input.status,
        paymentStatus:
          input.status === "COMPLETED"
            ? paidAmount >= totalAmount
              ? "PAID"
              : paidAmount > 0
              ? "PARTIAL"
              : "UNPAID"
            : "UNPAID",
        subtotalAmount,
        discountAmount: totalDiscount,
        taxableAmount: billingResult.taxableValue,
        taxAmount,
        cgstAmount: billingResult.cgstAmount,
        sgstAmount: billingResult.sgstAmount,
        igstAmount: billingResult.igstAmount,
        totalAmount,
        paidAmount,
        supplierGstin: billingResult.supplierGstin,
        supplierState: billingResult.supplierState,
        placeOfSupplyState: billingResult.placeOfSupplyState,
        supplyType: billingResult.supplyType,
        transactionType: input.transactionType || "POS_COUNTER",
        deliveryState: input.deliveryState || null,
        invoiceSnapshotJson: JSON.stringify(invoiceSnapshot),
        notes: input.notes,
      });

      for (const line of computedLines) {
        await executeAdminGraphql(M_CREATE_SALE_ITEM, {
          businessId,
          saleOrderId: saleId,
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discountAmount: line.totalLineDiscount ?? line.discountAmount,
          hsnCode: line.hsnCode || null,
          taxClassification: line.taxClassification || "TAXABLE",
          taxableValue: line.taxableValue ?? 0,
          taxRate: line.taxRate,
          taxInclusive: line.taxInclusive,
          cgstRate: line.cgstRate ?? 0,
          sgstRate: line.sgstRate ?? 0,
          igstRate: line.igstRate ?? 0,
          cgstAmount: line.cgstAmount ?? 0,
          sgstAmount: line.sgstAmount ?? 0,
          igstAmount: line.igstAmount ?? 0,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal,
        });
      }

      if (input.status === "COMPLETED") {
        if (hasSplitPayments && resolvedPayments.length > 0) {
          for (const rp of resolvedPayments) {
            await executeAdminGraphql(M_CREATE_SALE_PAYMENT, {
              businessId,
              saleOrderId: saleId,
              recordedByUserId: session.user.id,
              amount: rp.amount,
              paymentMethod: rp.method,
              referenceNumber: rp.referenceNumber,
            });
          }
        } else if (paidAmount > 0) {
          await executeAdminGraphql(M_CREATE_SALE_PAYMENT, {
            businessId,
            saleOrderId: saleId,
            recordedByUserId: session.user.id,
            amount: paidAmount,
            paymentMethod: isCreditSale ? "CASH" : input.paymentMethod,
            referenceNumber: input.referenceNumber,
          });
        }
        if (isCreditSale && creditAmount > 0 && customer && creditValidation?.ok) {
          const { recordCreditSaleEntry } = await import("@/lib/khata/service");
          await recordCreditSaleEntry({
            businessId,
            branchId: input.branchId,
            customer,
            saleOrderId: saleId,
            saleNumber,
            amount: creditAmount,
            dueDate: creditValidation.dueDate,
            actorUserId: session.user.id,
            managerApprovedByUserId: creditValidation.managerApprovedByUserId,
            managerApprovalReason: creditValidation.managerApprovalReason,
            note: input.notes || `POS Credit Sale ${saleNumber}`,
          });
        }

        for (const { line, inv, onHand, reserved } of invRecords) {
          await executeAdminGraphql(M_DEDUCT_STOCK_AND_LOG, {
            inventoryItemId: inv.id,
            quantityOnHand: onHand - line.quantity,
            reservedQuantity: reserved,
            updatedAt: now,
            businessId,
            branchId: input.branchId,
            productId: line.productId,
            userId: session.user.id,
            movementType: "SALE_OUT",
            quantityChange: -line.quantity,
            quantityBefore: onHand,
            quantityAfter: onHand - line.quantity,
            reason: `POS Sale ${saleNumber}`,
            referenceId: saleId,
          });
        }

        if (customer) {
          await executeAdminGraphql(M_UPDATE_CUSTOMER_STATS, {
            id: customer.id,
            totalOrders: Number(customer.totalOrders || 0) + 1,
            totalSpent: round2(Number(customer.totalSpent || 0) + totalAmount),
            lastPurchaseAt: now,
            updatedAt: now,
          });
          await applySaleLoyaltyTransactions({
            businessId,
            customer,
            saleId,
            saleNumber,
            actorUserId: session.user.id,
            finalTotal: totalAmount,
            redeemPoints: input.redeemPoints,
            config: loyaltyConfig,
          });
          import("@/lib/loyalty/rewards")
            .then(({ syncCustomerMembershipTier }) => syncCustomerMembershipTier(businessId, customer.id))
            .catch(() => null);
        }
      } else {
        for (const { line, inv, reserved } of invRecords) {
          await executeAdminGraphql(M_RESERVE_STOCK, {
            id: inv.id,
            reservedQuantity: reserved + line.quantity,
            updatedAt: now,
          });
        }
      }

      if (input.status === "COMPLETED") {
        await emitBusinessNotifications({
          businessId,
          branchId: input.branchId,
          type: "SALE",
          title: `New Sale Completed: ${saleNumber}`,
          message: `${customer ? customer.fullName : "Walk-in Customer"} • Total ₹${totalAmount.toFixed(2)} via ${input.paymentMethod}.`,
          referenceType: "SALE_ORDER",
          referenceId: saleId,
          actionUrl: "/dashboard/pos",
        });
        if (customer?.phone) {
          import("@/lib/messaging/engine")
            .then(({ dispatchNotificationEvent }) =>
              dispatchNotificationEvent({
                businessId,
                branchId: input.branchId,
                eventKey: "ORDER_CONFIRMATION",
                recipientPhone: customer.phone,
                recipientName: customer.fullName,
                customerId: customer.id,
                customerConsentJson: customer.communicationPreferencesJson ?? null,
                variables: {
                  orderNumber: saleNumber,
                  amount: `₹${totalAmount.toFixed(2)}`,
                },
                referenceType: "SALE_ORDER",
                referenceId: saleId,
                idempotencyKey: `pos-order:${saleId}`,
                actorUserId: session.user?.id || null,
              }).then(() =>
                paidAmount > 0
                  ? dispatchNotificationEvent({
                      businessId,
                      branchId: input.branchId,
                      eventKey: "PAYMENT_CONFIRMATION",
                      recipientPhone: customer.phone,
                      recipientName: customer.fullName,
                      customerId: customer.id,
                      customerConsentJson: customer.communicationPreferencesJson ?? null,
                      variables: {
                        orderNumber: saleNumber,
                        amount: `₹${paidAmount.toFixed(2)}`,
                        paymentMethod: input.paymentMethod,
                      },
                      referenceType: "SALE_PAYMENT",
                      referenceId: saleId,
                      idempotencyKey: `pos-pay:${saleId}`,
                      actorUserId: session.user?.id || null,
                    })
                  : null
              )
            )
            .catch(() => null);
        }
      }

      const detail = await getSaleOrderDetail(saleId);
      return {
        ok: true,
        detail: detail ? { ...detail, gstSummary } : null,
      };
    }
    return withPosLock(lockKeys[idx], () => runUnderLocks(idx + 1));
  };

  return runUnderLocks(0);
}

export async function updatePendingSaleStatus(session, saleId, body) {
  const action = String(body?.action || "").trim().toUpperCase();
  if (!["COMPLETE", "CANCEL"].includes(action)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Action must be COMPLETE or CANCEL." };
  }

  return withPosLock(`sale:${saleId}`, async () => {
    const detail = await getSaleOrderDetail(saleId);
    if (!detail) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Sale order not found." };
    }
    const sale = detail.sale;
    if (sale.status !== "PENDING") {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Only PENDING sales can be completed or cancelled." };
    }

    const now = new Date().toISOString();
    if (action === "CANCEL") {
      for (const item of detail.items) {
        const found = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
          businessId: sale.businessId,
          branchId: sale.branchId,
          productId: item.productId,
        });
        const inv = found?.inventoryItems?.[0];
        if (inv) {
          await executeAdminGraphql(M_RESERVE_STOCK, {
            id: inv.id,
            reservedQuantity: Math.max(0, Number(inv.reservedQuantity || 0) - item.quantity),
            updatedAt: now,
          });
        }
      }
      await executeAdminGraphql(M_UPDATE_SALE_STATUS, {
        id: sale.id,
        status: "CANCELLED",
        paymentStatus: "UNPAID",
        paidAmount: 0,
        updatedAt: now,
      });
    } else {
      const paymentMethod = String(body?.paymentMethod || "CASH").trim().toUpperCase();
      if (!SALE_PAYMENT_METHODS.includes(paymentMethod)) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select a valid payment method." };
      }

      await executeAdminGraphql(M_CREATE_SALE_PAYMENT, {
        businessId: sale.businessId,
        saleOrderId: sale.id,
        recordedByUserId: session.user.id,
        amount: sale.totalAmount,
        paymentMethod,
        referenceNumber: body?.referenceNumber ? String(body.referenceNumber).slice(0, 80) : null,
      });

      for (const item of detail.items) {
        const found = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
          businessId: sale.businessId,
          branchId: sale.branchId,
          productId: item.productId,
        });
        const inv = found?.inventoryItems?.[0];
        if (inv) {
          const onHand = Number(inv.quantityOnHand || 0);
          const reserved = Number(inv.reservedQuantity || 0);
          await executeAdminGraphql(M_DEDUCT_STOCK_AND_LOG, {
            inventoryItemId: inv.id,
            quantityOnHand: Math.max(0, onHand - item.quantity),
            reservedQuantity: Math.max(0, reserved - item.quantity),
            updatedAt: now,
            businessId: sale.businessId,
            branchId: sale.branchId,
            productId: item.productId,
            userId: session.user.id,
            movementType: "SALE_OUT",
            quantityChange: -item.quantity,
            quantityBefore: onHand,
            quantityAfter: Math.max(0, onHand - item.quantity),
            reason: `POS Sale ${sale.saleNumber}`,
            referenceId: sale.id,
          });
        }
      }

      await executeAdminGraphql(M_UPDATE_SALE_STATUS, {
        id: sale.id,
        status: "COMPLETED",
        paymentStatus: "PAID",
        paidAmount: sale.totalAmount,
        updatedAt: now,
      });

      if (sale.customer) {
        await executeAdminGraphql(M_UPDATE_CUSTOMER_STATS, {
          id: sale.customer.id,
          totalOrders: Number(sale.customer.totalOrders || 0) + 1,
          totalSpent: round2(Number(sale.customer.totalSpent || 0) + Number(sale.totalAmount || 0)),
          lastPurchaseAt: now,
          updatedAt: now,
        });
      }
    }

    return { ok: true, detail: await getSaleOrderDetail(sale.id) };
  });
}

const M_UPDATE_SALE_PAID_STATUS = `
  mutation UpdateSalePaidStatus($id: UUID!, $paidAmount: Float!, $paymentStatus: String!, $updatedAt: Timestamp!) {
    saleOrder_update(
      id: $id
      data: {
        paidAmount: $paidAmount
        paymentStatus: $paymentStatus
        updatedAt: $updatedAt
      }
    )
  }
`;

export async function recordAdditionalSalePayment(session, saleId, body) {
  return withPosLock(`sale-pay:${saleId}`, async () => {
    const detail = await getSaleOrderDetail(saleId);
    if (!detail?.sale) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Sale not found." };
    }
    const sale = detail.sale;
    const businessId = session.business.id;
    if (sale.businessId !== businessId) {
      return { ok: false, status: 403, code: "FORBIDDEN", message: "Access denied to this sale." };
    }
    if (sale.status === "CANCELLED") {
      return { ok: false, status: 422, code: "SALE_CANCELLED", message: "Cannot record payment for a cancelled sale." };
    }

    const method = String(body?.paymentMethod || body?.method || "CASH").trim().toUpperCase();
    if (!SALE_PAYMENT_METHODS.includes(method) || method === "CREDIT") {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select a valid payment method." };
    }

    const amount = round2(Number(body?.amount ?? 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Payment amount must be greater than zero." };
    }

    let referenceNumber = body?.referenceNumber ? String(body.referenceNumber).trim().slice(0, 80) : null;
    if (body?.intentId) {
      const { getPaymentIntentById } = await import("@/lib/payments/merchant/intentService");
      const intent = await getPaymentIntentById(String(body.intentId));
      if (!intent || intent.businessId !== businessId) {
        return { ok: false, status: 422, code: "INVALID_PAYMENT_INTENT", message: "Payment intent not found." };
      }
      if (intent.state !== "SUCCESS") {
        return { ok: false, status: 422, code: "PAYMENT_NOT_VERIFIED", message: `Payment intent not verified (${intent.state}).` };
      }
      referenceNumber = referenceNumber || intent.providerPaymentId || intent.txnRef;
    }

    // Prevent duplicate payment reference on same sale
    if (referenceNumber) {
      const dupRef = (detail.payments || []).find(
        (p) => p.referenceNumber && String(p.referenceNumber).trim() === referenceNumber
      );
      if (dupRef) {
        return { ok: true, detail, deduplicated: true };
      }
    }

    const alreadyPaid = round2(Number(sale.paidAmount || 0));
    const totalAmount = round2(Number(sale.totalAmount || 0));
    const remaining = round2(Math.max(0, totalAmount - alreadyPaid));

    if (amount > remaining + 0.01) {
      return {
        ok: false,
        status: 422,
        code: "OVERPAYMENT_NOT_ALLOWED",
        message: `Amount (${amount.toFixed(2)}) exceeds remaining balance (${remaining.toFixed(2)}).`,
      };
    }

    await executeAdminGraphql(M_CREATE_SALE_PAYMENT, {
      businessId,
      saleOrderId: sale.id,
      recordedByUserId: session.user?.id || null,
      amount,
      paymentMethod: method,
      referenceNumber,
    });

    const nextPaid = round2(Math.min(totalAmount, alreadyPaid + amount));
    const nextPaymentStatus = nextPaid >= totalAmount - 0.01 ? "PAID" : nextPaid > 0 ? "PARTIAL" : "UNPAID";
    await executeAdminGraphql(M_UPDATE_SALE_PAID_STATUS, {
      id: sale.id,
      paidAmount: nextPaid,
      paymentStatus: nextPaymentStatus,
      updatedAt: new Date().toISOString(),
    });

    return { ok: true, detail: await getSaleOrderDetail(sale.id) };
  });
}

export async function processSaleReturn(session, saleId, body) {
  const itemsInput = Array.isArray(body?.items) ? body.items : [];
  if (itemsInput.length === 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select at least one item to return." };
  }
  const refundMethod = String(body?.refundMethod || "CASH").trim().toUpperCase();
  if (!SALE_PAYMENT_METHODS.includes(refundMethod)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select a valid refund method." };
  }
  const idempotencyKey =
    String(body?.idempotencyKey || "").trim() || crypto.randomUUID();
  const reason = body?.reason ? String(body.reason).trim().slice(0, 255) : "Customer return";

  return withPosLock(`sale:${saleId}`, async () => {
    const detail = await getSaleOrderDetail(saleId);
    if (!detail) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Sale order not found." };
    }
    const sale = detail.sale;
    if (!["COMPLETED", "PARTIALLY_RETURNED"].includes(sale.status)) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Returns are only allowed on completed sales.",
      };
    }

    const dup = await executeAdminGraphql(Q_FIND_RETURN_BY_KEY, {
      saleOrderId: sale.id,
      idempotencyKey,
    });
    if (dup?.saleReturns?.length > 0) {
      return { ok: false, status: 409, code: "DUPLICATE_RETURN", message: "This return has already been processed." };
    }

    const itemMap = new Map(detail.items.map((i) => [i.id, i]));
    let refundAmount = 0;
    const validated = [];

    for (const entry of itemsInput) {
      const item = itemMap.get(String(entry?.saleItemId || "").trim());
      if (!item) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid saleItemId in return payload." };
      }
      const qty = Number(entry?.quantityReturned);
      if (!Number.isInteger(qty) || qty <= 0) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "quantityReturned must be a positive integer." };
      }
      const returnable = item.quantity - item.quantityReturned;
      if (qty > returnable) {
        return {
          ok: false,
          status: 422,
          code: "VALIDATION_ERROR",
          message: `Cannot return ${qty} units of ${item.product?.name}; only ${returnable} returnable.`,
        };
      }
      const unitNet = round2(Number(item.lineTotal) / item.quantity);
      refundAmount = round2(refundAmount + round2(unitNet * qty));
      validated.push({ item, qty });
    }

    const returnId = crypto.randomUUID();
    const now = new Date().toISOString();
    const newRefundedAmount = round2(Number(sale.refundedAmount || 0) + refundAmount);
    const allReturned = detail.items.every((i) => {
      const added = validated.find((v) => v.item.id === i.id)?.qty || 0;
      return i.quantityReturned + added >= i.quantity;
    });

    await executeAdminGraphql(M_PROCESS_RETURN, {
      returnId,
      businessId: sale.businessId,
      saleOrderId: sale.id,
      processedByUserId: session.user.id,
      idempotencyKey,
      refundAmount,
      refundMethod,
      reason,
      itemsJson: JSON.stringify(
        validated.map((v) => {
          const ratio = v.qty / v.item.quantity;
          return {
            saleItemId: v.item.id,
            productId: v.item.productId,
            productName: v.item.product?.name || "",
            hsnCode: v.item.hsnCode || null,
            taxClassification: v.item.taxClassification || "TAXABLE",
            taxRate: Number(v.item.taxRate || 0),
            cgstAmount: round2(Number(v.item.cgstAmount || 0) * ratio),
            sgstAmount: round2(Number(v.item.sgstAmount || 0) * ratio),
            igstAmount: round2(Number(v.item.igstAmount || 0) * ratio),
            taxAmount: round2(Number(v.item.taxAmount || 0) * ratio),
            quantityReturned: v.qty,
            supplierGstin: sale.supplierGstin || null,
            placeOfSupplyState: sale.placeOfSupplyState || null,
            supplyType: sale.supplyType || "INTRA_STATE",
          };
        })
      ),
      newRefundedAmount,
      newStatus: allReturned ? "RETURNED" : "PARTIALLY_RETURNED",
      newPaymentStatus: allReturned ? "REFUNDED" : sale.paymentStatus,
      updatedAt: now,
    });

    const returnedTaxable = round2(
      validated.reduce((s, v) => {
        const ratio = v.qty / v.item.quantity;
        return s + round2(Number(v.item.taxableValue || v.item.lineTotal || 0) * ratio);
      }, 0)
    );
    const returnedCgst = round2(
      validated.reduce(
        (s, v) => s + round2(Number(v.item.cgstAmount || 0) * (v.qty / v.item.quantity)),
        0
      )
    );
    const returnedSgst = round2(
      validated.reduce(
        (s, v) => s + round2(Number(v.item.sgstAmount || 0) * (v.qty / v.item.quantity)),
        0
      )
    );
    const returnedIgst = round2(
      validated.reduce(
        (s, v) => s + round2(Number(v.item.igstAmount || 0) * (v.qty / v.item.quantity)),
        0
      )
    );
    const returnedCess = round2(
      validated.reduce(
        (s, v) => s + round2(Number(v.item.cessAmount || 0) * (v.qty / v.item.quantity)),
        0
      )
    );

    await issueGstNote(sale.businessId, {
      branchId: sale.branchId,
      noteType: "CREDIT_NOTE",
      sourceType: "SALE_RETURN",
      originalInvoiceNumber: sale.invoiceNumber,
      originalSaleOrderId: sale.id,
      supplierGstin: sale.supplierGstin || null,
      placeOfSupplyState: sale.placeOfSupplyState || null,
      supplyType: sale.supplyType || "INTRA_STATE",
      taxableAmount: returnedTaxable,
      cgstAmount: returnedCgst,
      sgstAmount: returnedSgst,
      igstAmount: returnedIgst,
      cessAmount: returnedCess,
      totalAmount: refundAmount,
      reason,
    }).catch((err) => console.error("Failed to issue GST Credit Note:", err));

    if (
      sale.customerId &&
      refundAmount > 0 &&
      (sale.paymentStatus !== "PAID" || refundMethod === "CREDIT" || refundMethod === "OTHER")
    ) {
      import("@/lib/khata/service")
        .then(({ recordSalesReturnCreditEntry }) =>
          recordSalesReturnCreditEntry({
            businessId: sale.businessId,
            branchId: sale.branchId,
            customerId: sale.customerId,
            customerName: sale.customerName || "Customer",
            saleOrderId: sale.id,
            saleNumber: sale.saleNumber,
            returnId,
            amount: refundAmount,
            actorUserId: session.user.id,
            reason,
          })
        )
        .catch(() => null);
    }

    if (sale.customerId && refundAmount > 0) {
      const refundRatio = Number(sale.totalAmount || 0) > 0 ? Math.min(1, refundAmount / Number(sale.totalAmount)) : 1;
      import("@/lib/loyalty/rewards")
        .then(({ reverseSaleLoyaltyPoints }) =>
          reverseSaleLoyaltyPoints({
            businessId: sale.businessId,
            customerId: sale.customerId,
            saleOrderId: sale.id,
            refundRatio,
            actorUserId: session.user.id,
            reason: `Return reversal for ${sale.saleNumber}`,
          })
        )
        .catch(() => null);
    }

    for (const { item, qty } of validated) {
      const found = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
        businessId: sale.businessId,
        branchId: sale.branchId,
        productId: item.productId,
      });
      const inv = found?.inventoryItems?.[0];
      if (inv) {
        const before = Number(inv.quantityOnHand || 0);
        await executeAdminGraphql(M_RESTORE_ITEM_AND_LOG, {
          saleItemId: item.id,
          quantityReturned: item.quantityReturned + qty,
          inventoryItemId: inv.id,
          quantityOnHand: before + qty,
          updatedAt: now,
          businessId: sale.businessId,
          branchId: sale.branchId,
          productId: item.productId,
          userId: session.user.id,
          quantityChange: qty,
          quantityBefore: before,
          quantityAfter: before + qty,
          reason: `Sale Return ${sale.saleNumber}`,
          referenceId: returnId,
        });
      }
    }

    return { ok: true, detail: await getSaleOrderDetail(sale.id) };
  });
}
