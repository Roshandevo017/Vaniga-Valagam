import crypto from "node:crypto";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import { recordPurchaseItcEntry } from "@/lib/gst/gst-compliance-service";
import {
  calculateGstLine,
  determinePlaceOfSupply,
  normalizeIndianState,
} from "@/lib/tax/gstEngine";

export const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "UPI", "CHEQUE", "CARD"];

const globalForPurchase = globalThis;
if (!globalForPurchase.__vvPurchaseLocks) {
  globalForPurchase.__vvPurchaseLocks = new Map();
}
const purchaseLocks = globalForPurchase.__vvPurchaseLocks;

async function withPurchaseLock(key, fn) {
  const prev = purchaseLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((r) => {
    release = r;
  });
  const chained = prev.then(() => current);
  purchaseLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (purchaseLocks.get(key) === chained) {
      purchaseLocks.delete(key);
    }
  }
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const Q_LIST_PURCHASES = `
  query ListPurchasesData($businessId: UUID!) {
    purchaseOrders(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      branchId
      supplierId
      purchaseNumber
      referenceNumber
      purchaseDate
      status
      paymentStatus
      subtotalAmount
      discountAmount
      taxAmount
      totalAmount
      paidAmount
      notes
      approvedAt
      receivedAt
      createdAt
      updatedAt
      branch {
        id
        code
        name
      }
      supplier {
        id
        companyName
        phone
      }
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
    suppliers(where: { businessId: { eq: $businessId } }) {
      id
      companyName
      phone
      isActive
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      name
      sku
      costPrice
      taxRate
      isActive
    }
  }
`;

const Q_GET_PURCHASE_DETAIL = `
  query GetPurchaseOrderDetail($id: UUID!) {
    purchaseOrder(id: $id) {
      id
      businessId
      branchId
      supplierId
      createdByUserId
      approvedByUserId
      purchaseNumber
      referenceNumber
      purchaseDate
      status
      paymentStatus
      subtotalAmount
      discountAmount
      taxAmount
      totalAmount
      paidAmount
      notes
      approvedAt
      receivedAt
      createdAt
      updatedAt
      branch {
        id
        code
        name
      }
      supplier {
        id
        companyName
        phone
        email
        taxIdentifier
        outstandingAmount
        totalPurchases
        totalPurchasedAmount
      }
      createdBy {
        id
        fullName
      }
      approvedBy {
        id
        fullName
      }
    }
    purchaseItems(where: { purchaseOrderId: { eq: $id } }) {
      id
      purchaseOrderId
      productId
      quantityOrdered
      quantityReceived
      unitCost
      discountAmount
      taxRate
      taxAmount
      lineTotal
      product {
        id
        name
        sku
        unit
      }
    }
    purchaseReceipts(where: { purchaseOrderId: { eq: $id } }) {
      id
      idempotencyKey
      itemsJson
      notes
      receivedAt
      receivedBy {
        id
        fullName
      }
    }
    supplierPayments(where: { purchaseOrderId: { eq: $id } }) {
      id
      amount
      paymentMethod
      referenceNumber
      notes
      paidAt
      recordedBy {
        id
        fullName
      }
    }
  }
`;

const Q_VERIFY_SUPPLIER_AND_BRANCH = `
  query VerifySupplierAndBranch($supplierId: UUID!, $branchId: UUID!) {
    supplier(id: $supplierId) {
      id
      businessId
      companyName
      state
      taxIdentifier
      outstandingAmount
      totalPurchases
      totalPurchasedAmount
    }
    branch(id: $branchId) {
      id
      businessId
      code
      name
      state
    }
  }
`;

const Q_PRODUCTS_BY_BUSINESS = `
  query ProductsByBusiness($businessId: UUID!) {
    products(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      name
      sku
      taxRate
    }
  }
`;

const Q_FIND_RECEIPT_BY_KEY = `
  query FindReceiptByKey($purchaseOrderId: UUID!, $idempotencyKey: String!) {
    purchaseReceipts(
      where: {
        _and: [
          { purchaseOrderId: { eq: $purchaseOrderId } },
          { idempotencyKey: { eq: $idempotencyKey } }
        ]
      }
      limit: 1
    ) {
      id
    }
  }
`;

const Q_FIND_INVENTORY_ITEM = `
  query FindInventoryForPurchase($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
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
      reorderLevel
    }
  }
`;

const M_CREATE_PURCHASE_ORDER = `
  mutation CreatePurchaseOrder(
    $id: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $supplierId: UUID!
    $createdByUserId: UUID
    $purchaseNumber: String!
    $referenceNumber: String
    $status: String!
    $subtotalAmount: Float!
    $discountAmount: Float!
    $taxAmount: Float!
    $totalAmount: Float!
    $notes: String
  ) {
    purchaseOrder_insert(
      data: {
        id: $id
        businessId: $businessId
        branchId: $branchId
        supplierId: $supplierId
        createdByUserId: $createdByUserId
        purchaseNumber: $purchaseNumber
        referenceNumber: $referenceNumber
        status: $status
        paymentStatus: "UNPAID"
        subtotalAmount: $subtotalAmount
        discountAmount: $discountAmount
        taxAmount: $taxAmount
        totalAmount: $totalAmount
        paidAmount: 0
        notes: $notes
      }
    )
  }
`;

const M_CREATE_PURCHASE_ITEM = `
  mutation CreatePurchaseItem(
    $businessId: UUID!
    $purchaseOrderId: UUID!
    $productId: UUID!
    $quantityOrdered: Int!
    $unitCost: Float!
    $discountAmount: Float!
    $taxRate: Float!
    $taxAmount: Float!
    $lineTotal: Float!
  ) {
    purchaseItem_insert(
      data: {
        businessId: $businessId
        purchaseOrderId: $purchaseOrderId
        productId: $productId
        quantityOrdered: $quantityOrdered
        quantityReceived: 0
        unitCost: $unitCost
        discountAmount: $discountAmount
        taxRate: $taxRate
        taxAmount: $taxAmount
        lineTotal: $lineTotal
      }
    )
  }
`;

const M_UPDATE_PURCHASE_STATUS = `
  mutation UpdatePurchaseStatus(
    $id: UUID!
    $status: String!
    $approvedByUserId: UUID
    $approvedAt: Timestamp
    $receivedAt: Timestamp
    $updatedAt: Timestamp!
  ) {
    purchaseOrder_update(
      id: $id
      data: {
        status: $status
        approvedByUserId: $approvedByUserId
        approvedAt: $approvedAt
        receivedAt: $receivedAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_APPROVE_AND_UPDATE_SUPPLIER = `
  mutation ApproveAndUpdateSupplier(
    $poId: UUID!
    $approvedByUserId: UUID
    $approvedAt: Timestamp!
    $updatedAt: Timestamp!
    $supplierId: UUID!
    $totalPurchases: Int!
    $totalPurchasedAmount: Float!
    $outstandingAmount: Float!
  ) {
    purchaseOrder_update(
      id: $poId
      data: {
        status: "APPROVED"
        approvedByUserId: $approvedByUserId
        approvedAt: $approvedAt
        updatedAt: $updatedAt
      }
    )
    supplier_update(
      id: $supplierId
      data: {
        totalPurchases: $totalPurchases
        totalPurchasedAmount: $totalPurchasedAmount
        outstandingAmount: $outstandingAmount
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_RECEIVE_ITEM_AND_STOCK_INSERT = `
  mutation ReceiveItemAndInsertStock(
    $purchaseItemId: UUID!
    $quantityReceived: Int!
    $updatedAt: Timestamp!
    $inventoryItemId: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $productId: UUID!
    $quantityOnHand: Int!
    $userId: UUID
    $quantityChange: Int!
    $quantityBefore: Int!
    $quantityAfter: Int!
    $reason: String
    $referenceId: UUID
  ) {
    purchaseItem_update(
      id: $purchaseItemId
      data: {
        quantityReceived: $quantityReceived
        updatedAt: $updatedAt
      }
    )
    inventoryItem_insert(
      data: {
        id: $inventoryItemId
        businessId: $businessId
        branchId: $branchId
        productId: $productId
        quantityOnHand: $quantityOnHand
        reservedQuantity: 0
        reorderLevel: 0
      }
    )
    stockMovement_insert(
      data: {
        businessId: $businessId
        branchId: $branchId
        productId: $productId
        userId: $userId
        movementType: "PURCHASE_RECEIPT"
        quantityChange: $quantityChange
        quantityBefore: $quantityBefore
        quantityAfter: $quantityAfter
        reason: $reason
        referenceId: $referenceId
      }
    )
  }
`;

const M_RECEIVE_ITEM_AND_STOCK_UPDATE = `
  mutation ReceiveItemAndUpdateStock(
    $purchaseItemId: UUID!
    $quantityReceived: Int!
    $updatedAt: Timestamp!
    $inventoryItemId: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $productId: UUID!
    $quantityOnHand: Int!
    $userId: UUID
    $quantityChange: Int!
    $quantityBefore: Int!
    $quantityAfter: Int!
    $reason: String
    $referenceId: UUID
  ) {
    purchaseItem_update(
      id: $purchaseItemId
      data: {
        quantityReceived: $quantityReceived
        updatedAt: $updatedAt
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
        movementType: "PURCHASE_RECEIPT"
        quantityChange: $quantityChange
        quantityBefore: $quantityBefore
        quantityAfter: $quantityAfter
        reason: $reason
        referenceId: $referenceId
      }
    )
  }
`;

const M_INSERT_RECEIPT = `
  mutation InsertPurchaseReceipt(
    $id: UUID!
    $businessId: UUID!
    $purchaseOrderId: UUID!
    $receivedByUserId: UUID
    $idempotencyKey: String!
    $itemsJson: String!
    $notes: String
  ) {
    purchaseReceipt_insert(
      data: {
        id: $id
        businessId: $businessId
        purchaseOrderId: $purchaseOrderId
        receivedByUserId: $receivedByUserId
        idempotencyKey: $idempotencyKey
        itemsJson: $itemsJson
        notes: $notes
      }
    )
  }
`;

const M_RECORD_SUPPLIER_PAYMENT = `
  mutation RecordSupplierPayment(
    $paymentId: UUID!
    $businessId: UUID!
    $purchaseOrderId: UUID!
    $supplierId: UUID!
    $recordedByUserId: UUID
    $amount: Float!
    $paymentMethod: String!
    $referenceNumber: String
    $notes: String
    $newPaidAmount: Float!
    $newPaymentStatus: String!
    $newSupplierOutstanding: Float!
    $updatedAt: Timestamp!
  ) {
    supplierPayment_insert(
      data: {
        id: $paymentId
        businessId: $businessId
        purchaseOrderId: $purchaseOrderId
        supplierId: $supplierId
        recordedByUserId: $recordedByUserId
        amount: $amount
        paymentMethod: $paymentMethod
        referenceNumber: $referenceNumber
        notes: $notes
      }
    )
    purchaseOrder_update(
      id: $purchaseOrderId
      data: {
        paidAmount: $newPaidAmount
        paymentStatus: $newPaymentStatus
        updatedAt: $updatedAt
      }
    )
    supplier_update(
      id: $supplierId
      data: {
        outstandingAmount: $newSupplierOutstanding
        updatedAt: $updatedAt
      }
    )
  }
`;

export function getPurchasePermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const role = session?.user?.role;
  const canManage =
    hasPermission(perms, "inventory:write") &&
    (role === USER_ROLES.BUSINESS_OWNER ||
      role === USER_ROLES.BUSINESS_ADMIN ||
      role === USER_ROLES.BRANCH_MANAGER);
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;

  return {
    canRead: canManage,
    canCreate: canManage,
    canSubmit: canManage,
    canApprove: canManage && isBusinessWide,
    canReceive: canManage,
    canPay: canManage,
    isBusinessWide,
  };
}

export function canAccessPurchaseForSession(session, po) {
  if (!session?.authenticated || !session?.business?.id || !po) return false;
  const perms = getPurchasePermissionsForSession(session);
  if (!perms.canRead) return false;
  if (po.businessId !== session.business.id) return false;
  if (perms.isBusinessWide) return true;
  const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
  return allowed.has(po.branchId);
}

export function validatePurchaseCreatePayload(body) {
  const allowed = new Set([
    "supplierId",
    "branchId",
    "referenceNumber",
    "orderDiscount",
    "notes",
    "items",
    "submitImmediately",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid purchase payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in purchase payload." };
  }

  const supplierId = String(body.supplierId || "").trim();
  const branchId = String(body.branchId || "").trim();
  if (!isValidUuid(supplierId) || !isValidUuid(branchId)) {
    return { valid: false, message: "Valid supplierId and branchId are required." };
  }

  const orderDiscount = round2(Number(body.orderDiscount ?? 0));
  if (!Number.isFinite(orderDiscount) || orderDiscount < 0) {
    return { valid: false, message: "Order discount must be a non-negative number." };
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { valid: false, message: "At least one purchase line item is required." };
  }

  const parsedItems = [];
  for (const item of body.items) {
    const productId = String(item?.productId || "").trim();
    if (!isValidUuid(productId)) {
      return { valid: false, message: "Each line item requires a valid productId." };
    }
    const quantityOrdered = Number(item?.quantityOrdered);
    if (!Number.isInteger(quantityOrdered) || quantityOrdered <= 0) {
      return { valid: false, message: "Line item quantityOrdered must be a positive integer." };
    }
    const unitCost = round2(Number(item?.unitCost));
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      return { valid: false, message: "Line item unitCost must be a non-negative number." };
    }
    const discountAmount = round2(Number(item?.discountAmount ?? 0));
    if (!Number.isFinite(discountAmount) || discountAmount < 0) {
      return { valid: false, message: "Line item discountAmount must be non-negative." };
    }
    if (discountAmount > round2(quantityOrdered * unitCost)) {
      return { valid: false, message: "Line item discount cannot exceed line subtotal." };
    }
    let taxRate = null;
    if (item?.taxRate !== undefined && item?.taxRate !== null && item?.taxRate !== "") {
      taxRate = Number(item.taxRate);
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
        return { valid: false, message: "Line item taxRate must be between 0 and 100." };
      }
    }
    parsedItems.push({
      productId,
      quantityOrdered,
      unitCost,
      discountAmount,
      taxRate,
    });
  }

  const referenceNumber = body.referenceNumber ? String(body.referenceNumber).trim() : "";
  if (referenceNumber.length > 80) {
    return { valid: false, message: "Reference number cannot exceed 80 characters." };
  }
  const notes = body.notes ? String(body.notes).trim() : "";
  if (notes.length > 2000) {
    return { valid: false, message: "Notes cannot exceed 2000 characters." };
  }

  return {
    valid: true,
    data: {
      supplierId,
      branchId,
      referenceNumber: referenceNumber || null,
      orderDiscount,
      notes: notes || null,
      items: parsedItems,
      submitImmediately: Boolean(body.submitImmediately),
    },
  };
}

export async function listPurchasesForBusiness(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_PURCHASES, { businessId });
  let orders = data?.purchaseOrders || [];
  const branches = data?.branches || [];
  const suppliers = data?.suppliers || [];
  const products = data?.products || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    orders = orders.filter((o) => allowed.has(o.branchId));
  }

  const summary = {
    totalOrders: orders.length,
    pendingApproval: orders.filter((o) => o.status === "SUBMITTED").length,
    awaitingReceiving: orders.filter((o) =>
      ["APPROVED", "PARTIALLY_RECEIVED"].includes(o.status)
    ).length,
    totalOutstanding: round2(
      orders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((s, o) => s + Math.max(0, Number(o.totalAmount || 0) - Number(o.paidAmount || 0)), 0)
    ),
  };

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    orders = orders.filter((o) =>
      [o.purchaseNumber, o.referenceNumber, o.supplier?.companyName, o.branch?.code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const status = String(options.status || "ALL").trim().toUpperCase();
  if (status && status !== "ALL") {
    orders = orders.filter((o) => o.status === status);
  }

  const paymentStatus = String(options.paymentStatus || "ALL").trim().toUpperCase();
  if (paymentStatus && paymentStatus !== "ALL") {
    orders = orders.filter((o) => o.paymentStatus === paymentStatus);
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    orders = orders.filter((o) => o.branchId === branchId);
  }

  orders.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return {
    orders,
    summary,
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : branches,
    suppliers,
    products,
  };
}

export async function getPurchaseOrderDetail(id) {
  const data = await executeAdminGraphql(Q_GET_PURCHASE_DETAIL, { id });
  if (!data?.purchaseOrder) return null;
  return {
    order: data.purchaseOrder,
    items: data.purchaseItems || [],
    receipts: (data.purchaseReceipts || []).map((r) => ({
      ...r,
      items: (() => {
        try {
          return JSON.parse(r.itemsJson);
        } catch {
          return [];
        }
      })(),
    })),
    payments: (data.supplierPayments || []).sort((a, b) =>
      String(b.paidAt).localeCompare(String(a.paidAt))
    ),
  };
}

export async function createPurchaseOrder(session, input) {
  const businessId = session.business.id;
  const rel = await executeAdminGraphql(Q_VERIFY_SUPPLIER_AND_BRANCH, {
    supplierId: input.supplierId,
    branchId: input.branchId,
  });
  if (!rel?.supplier || rel.supplier.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Supplier does not belong to this business." };
  }
  if (!rel?.branch || rel.branch.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Branch does not belong to this business." };
  }

  const prodData = await executeAdminGraphql(Q_PRODUCTS_BY_BUSINESS, { businessId });
  const productMap = new Map((prodData?.products || []).map((p) => [p.id, p]));

  let subtotalAmount = 0;
  let lineDiscounts = 0;
  let taxAmount = 0;
  const computedLines = [];

  const purchaseSupply = determinePlaceOfSupply({
    transactionType: "PURCHASE",
    supplierState: normalizeIndianState(rel.supplier.state, rel.supplier.taxIdentifier),
    deliveryState: normalizeIndianState(rel.branch.state),
  });

  const preppedLines = [];
  for (const item of input.items) {
    const product = productMap.get(item.productId);
    if (!product) {
      return { ok: false, status: 403, code: "FORBIDDEN", message: "One or more products do not belong to this business." };
    }
    const lineGross = round2(item.quantityOrdered * item.unitCost);
    const lineNet = round2(Math.max(0, lineGross - item.discountAmount));
    subtotalAmount = round2(subtotalAmount + lineGross);
    lineDiscounts = round2(lineDiscounts + item.discountAmount);
    preppedLines.push({ item, product, lineNet });
  }

  const netSubtotal = round2(subtotalAmount - lineDiscounts);
  if (input.orderDiscount > netSubtotal) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Order discount exceeds net subtotal." };
  }

  let allocatedOrderDiscount = 0;
  for (let idx = 0; idx < preppedLines.length; idx++) {
    const { item, product, lineNet } = preppedLines[idx];
    const isLast = idx === preppedLines.length - 1;
    const lineOrderDiscount =
      input.orderDiscount > 0 && netSubtotal > 0
        ? isLast
          ? round2(input.orderDiscount - allocatedOrderDiscount)
          : round2((lineNet / netSubtotal) * input.orderDiscount)
        : 0;
    allocatedOrderDiscount = round2(allocatedOrderDiscount + lineOrderDiscount);
    const taxable = round2(Math.max(0, lineNet - lineOrderDiscount));
    const gstLine = calculateGstLine({
      netAmount: taxable,
      product: { ...product, taxInclusive: false },
      supplyType: purchaseSupply.supplyType,
      overrideTaxRate: item.taxRate,
    });
    const effectiveTaxRate = gstLine.taxRate;
    const lineTax = gstLine.taxAmount;
    const lineTotal = gstLine.lineTotal;

    taxAmount = round2(taxAmount + lineTax);

    computedLines.push({
      productId: item.productId,
      quantityOrdered: item.quantityOrdered,
      unitCost: item.unitCost,
      discountAmount: item.discountAmount,
      taxRate: effectiveTaxRate,
      taxAmount: lineTax,
      lineTotal,
    });
  }

  const totalDiscount = round2(lineDiscounts + input.orderDiscount);
  const totalAmount = round2(Math.max(0, subtotalAmount - totalDiscount + taxAmount));

  const poId = crypto.randomUUID();
  const poNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  await executeAdminGraphql(M_CREATE_PURCHASE_ORDER, {
    id: poId,
    businessId,
    branchId: input.branchId,
    supplierId: input.supplierId,
    createdByUserId: session.user.id,
    purchaseNumber: poNumber,
    referenceNumber: input.referenceNumber,
    status: input.submitImmediately ? "SUBMITTED" : "DRAFT",
    subtotalAmount,
    discountAmount: totalDiscount,
    taxAmount,
    totalAmount,
    notes: input.notes,
  });

  for (const line of computedLines) {
    await executeAdminGraphql(M_CREATE_PURCHASE_ITEM, {
      businessId,
      purchaseOrderId: poId,
      ...line,
    });
  }

  const detail = await getPurchaseOrderDetail(poId);
  if (taxAmount > 0) {
    const isInter = purchaseSupply.supplyType === "INTER_STATE";
    await recordPurchaseItcEntry(businessId, {
      branchId: input.branchId,
      purchaseOrderId: poId,
      supplierGstin: rel.supplier.taxIdentifier || null,
      supplierName: rel.supplier.companyName || null,
      invoiceNumber: input.referenceNumber || poNumber,
      invoiceDate: new Date().toISOString(),
      taxableAmount: round2(subtotalAmount - totalDiscount),
      igstAmount: isInter ? taxAmount : 0,
      cgstAmount: isInter ? 0 : round2(taxAmount / 2),
      sgstAmount: isInter ? 0 : round2(taxAmount - round2(taxAmount / 2)),
      cessAmount: 0,
    }).catch((err) => console.error("Failed to record Purchase ITC entry:", err));
  }
  await emitBusinessNotifications({
    businessId,
    branchId: input.branchId,
    type: "PURCHASE",
    title: `Purchase Order ${poNumber} created`,
    message: `PO ${poNumber} (${input.submitImmediately ? "SUBMITTED" : "DRAFT"}) for ₹${totalAmount.toFixed(2)}.`,
    referenceType: "PURCHASE_ORDER",
    referenceId: poId,
    actionUrl: `/dashboard/purchases/${poId}`,
  });
  return { ok: true, detail };
}

export async function transitionPurchaseStatus(session, purchaseId, action) {
  return withPurchaseLock(`po:${purchaseId}`, async () => {
    const detail = await getPurchaseOrderDetail(purchaseId);
    if (!detail) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Purchase order not found." };
    }
    const po = detail.order;
    const now = new Date().toISOString();

    if (action === "SUBMIT") {
      if (po.status !== "DRAFT") {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Only DRAFT purchases can be submitted." };
      }
      await executeAdminGraphql(M_UPDATE_PURCHASE_STATUS, {
        id: po.id,
        status: "SUBMITTED",
        approvedByUserId: null,
        approvedAt: null,
        receivedAt: null,
        updatedAt: now,
      });
    } else if (action === "APPROVE") {
      if (!["DRAFT", "SUBMITTED"].includes(po.status)) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Only DRAFT or SUBMITTED purchases can be approved." };
      }
      const sup = po.supplier;
      await executeAdminGraphql(M_APPROVE_AND_UPDATE_SUPPLIER, {
        poId: po.id,
        approvedByUserId: session.user.id,
        approvedAt: now,
        updatedAt: now,
        supplierId: po.supplierId,
        totalPurchases: Number(sup?.totalPurchases || 0) + 1,
        totalPurchasedAmount: round2(Number(sup?.totalPurchasedAmount || 0) + Number(po.totalAmount || 0)),
        outstandingAmount: round2(Number(sup?.outstandingAmount || 0) + Number(po.totalAmount || 0)),
      });
    } else if (action === "CANCEL") {
      if (!["DRAFT", "SUBMITTED"].includes(po.status)) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Only DRAFT or SUBMITTED purchases can be cancelled." };
      }
      await executeAdminGraphql(M_UPDATE_PURCHASE_STATUS, {
        id: po.id,
        status: "CANCELLED",
        approvedByUserId: null,
        approvedAt: null,
        receivedAt: null,
        updatedAt: now,
      });
    } else {
      return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Unsupported workflow action." };
    }

    return { ok: true, detail: await getPurchaseOrderDetail(po.id) };
  });
}

export async function receivePurchaseStock(session, purchaseId, body) {
  const itemsInput = Array.isArray(body?.items) ? body.items : [];
  if (itemsInput.length === 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "At least one item quantity must be provided." };
  }
  const idempotencyKey =
    String(body?.idempotencyKey || "").trim() || crypto.randomUUID();
  if (idempotencyKey.length > 80) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "idempotencyKey cannot exceed 80 characters." };
  }
  const notes = body?.notes ? String(body.notes).trim().slice(0, 255) : null;

  return withPurchaseLock(`po:${purchaseId}`, async () => {
    const detail = await getPurchaseOrderDetail(purchaseId);
    if (!detail) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Purchase order not found." };
    }
    const po = detail.order;
    if (!["APPROVED", "PARTIALLY_RECEIVED"].includes(po.status)) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Only APPROVED or PARTIALLY_RECEIVED purchases can receive stock.",
      };
    }

    const dupReceipt = await executeAdminGraphql(Q_FIND_RECEIPT_BY_KEY, {
      purchaseOrderId: po.id,
      idempotencyKey,
    });
    if (dupReceipt?.purchaseReceipts?.length > 0) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_RECEIPT",
        message: "This receiving batch has already been processed.",
      };
    }

    const itemById = new Map(detail.items.map((i) => [i.id, i]));
    const validatedReceive = [];

    for (const entry of itemsInput) {
      const item = itemById.get(String(entry?.purchaseItemId || "").trim());
      if (!item) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Invalid purchaseItemId in receiving payload." };
      }
      const qty = Number(entry?.quantityReceived);
      if (!Number.isInteger(qty) || qty <= 0) {
        return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "quantityReceived must be a positive integer." };
      }
      const remaining = item.quantityOrdered - item.quantityReceived;
      if (qty > remaining) {
        return {
          ok: false,
          status: 422,
          code: "VALIDATION_ERROR",
          message: `Cannot receive ${qty} units for ${item.product?.name}; only ${remaining} remaining.`,
        };
      }
      validatedReceive.push({ item, qty });
    }

    const receiptId = crypto.randomUUID();
    const now = new Date().toISOString();

    await executeAdminGraphql(M_INSERT_RECEIPT, {
      id: receiptId,
      businessId: po.businessId,
      purchaseOrderId: po.id,
      receivedByUserId: session.user.id,
      idempotencyKey,
      itemsJson: JSON.stringify(
        validatedReceive.map((v) => ({
          purchaseItemId: v.item.id,
          productId: v.item.productId,
          productName: v.item.product?.name || "",
          quantityReceived: v.qty,
        }))
      ),
      notes,
    });

    for (const { item, qty } of validatedReceive) {
      const foundInv = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
        businessId: po.businessId,
        branchId: po.branchId,
        productId: item.productId,
      });
      const existingInv = foundInv?.inventoryItems?.[0] || null;
      const before = existingInv ? Number(existingInv.quantityOnHand || 0) : 0;
      const after = before + qty;

      if (!existingInv) {
        await executeAdminGraphql(M_RECEIVE_ITEM_AND_STOCK_INSERT, {
          purchaseItemId: item.id,
          quantityReceived: item.quantityReceived + qty,
          updatedAt: now,
          inventoryItemId: crypto.randomUUID(),
          businessId: po.businessId,
          branchId: po.branchId,
          productId: item.productId,
          quantityOnHand: after,
          userId: session.user.id,
          quantityChange: qty,
          quantityBefore: before,
          quantityAfter: after,
          reason: `Purchase ${po.purchaseNumber} received`,
          referenceId: receiptId,
        });
      } else {
        await executeAdminGraphql(M_RECEIVE_ITEM_AND_STOCK_UPDATE, {
          purchaseItemId: item.id,
          quantityReceived: item.quantityReceived + qty,
          updatedAt: now,
          inventoryItemId: existingInv.id,
          businessId: po.businessId,
          branchId: po.branchId,
          productId: item.productId,
          quantityOnHand: after,
          userId: session.user.id,
          quantityChange: qty,
          quantityBefore: before,
          quantityAfter: after,
          reason: `Purchase ${po.purchaseNumber} received`,
          referenceId: receiptId,
        });
      }
    }

    const updatedDetail = await getPurchaseOrderDetail(po.id);
    const allReceived = updatedDetail.items.every(
      (i) => i.quantityReceived >= i.quantityOrdered
    );
    await executeAdminGraphql(M_UPDATE_PURCHASE_STATUS, {
      id: po.id,
      status: allReceived ? "RECEIVED" : "PARTIALLY_RECEIVED",
      approvedByUserId: po.approvedByUserId,
      approvedAt: po.approvedAt,
      receivedAt: allReceived ? now : po.receivedAt,
      updatedAt: now,
    });

    return { ok: true, detail: await getPurchaseOrderDetail(po.id) };
  });
}

export async function recordSupplierPayment(session, purchaseId, body) {
  const amount = round2(Number(body?.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Payment amount must be greater than 0." };
  }
  const paymentMethod = String(body?.paymentMethod || "").trim().toUpperCase();
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Select a valid payment method." };
  }
  const referenceNumber = body?.referenceNumber
    ? String(body.referenceNumber).trim().slice(0, 80)
    : null;
  const notes = body?.notes ? String(body.notes).trim().slice(0, 255) : null;

  return withPurchaseLock(`po:${purchaseId}`, async () => {
    const detail = await getPurchaseOrderDetail(purchaseId);
    if (!detail) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Purchase order not found." };
    }
    const po = detail.order;
    if (!["APPROVED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(po.status)) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Payments can only be recorded for approved or received orders.",
      };
    }

    const remaining = round2(Number(po.totalAmount || 0) - Number(po.paidAmount || 0));
    if (amount > remaining) {
      return {
        ok: false,
        status: 422,
        code: "VALIDATION_ERROR",
        message: `Payment exceeds remaining balance (${remaining.toFixed(2)}).`,
      };
    }

    const paymentId = crypto.randomUUID();
    const now = new Date().toISOString();
    const newPaidAmount = round2(Number(po.paidAmount || 0) + amount);
    const newPaymentStatus = newPaidAmount >= Number(po.totalAmount || 0) ? "PAID" : "PARTIAL";
    const newSupplierOutstanding = round2(
      Math.max(0, Number(po.supplier?.outstandingAmount || 0) - amount)
    );

    const res = await executeAdminGraphql(M_RECORD_SUPPLIER_PAYMENT, {
      paymentId,
      businessId: po.businessId,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      recordedByUserId: session.user.id,
      amount,
      paymentMethod,
      referenceNumber,
      notes,
      newPaidAmount,
      newPaymentStatus,
      newSupplierOutstanding,
      updatedAt: now,
    });

    if (!res?.supplierPayment_insert?.id) {
      return {
        ok: false,
        status: 503,
        code: "PAYMENT_NOT_VERIFIED",
        message: "Payment record could not be verified.",
      };
    }

    return { ok: true, detail: await getPurchaseOrderDetail(po.id) };
  });
}
