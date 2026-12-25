import crypto from "node:crypto";
import { hasPermission, USER_ROLES } from "@/lib/auth/rbac";
import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { emitBusinessNotifications } from "@/lib/notifications/service";

const globalForInventory = globalThis;
if (!globalForInventory.__vvInventoryLocks) {
  globalForInventory.__vvInventoryLocks = new Map();
}
const inventoryLocks = globalForInventory.__vvInventoryLocks;

/**
 * Serializes concurrency-sensitive stock mutations per lock key so parallel
 * requests cannot interleave read-modify-write cycles or create negative stock.
 */
async function withInventoryLock(key, fn) {
  const previous = inventoryLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  inventoryLocks.set(key, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (inventoryLocks.get(key) === chained) {
      inventoryLocks.delete(key);
    }
  }
}

const Q_INVENTORY_OVERVIEW = `
  query GetInventoryOverview($businessId: UUID!) {
    inventoryItems(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      branchId
      productId
      quantityOnHand
      reservedQuantity
      reorderLevel
      createdAt
      updatedAt
      branch {
        id
        code
        name
      }
      product {
        id
        name
        sku
        barcode
        unit
        isActive
      }
    }
    branches(where: { businessId: { eq: $businessId } }) {
      id
      code
      name
      isActive
    }
    products(where: { businessId: { eq: $businessId } }) {
      id
      name
      sku
      barcode
      unit
      branchId
      isActive
    }
  }
`;

const Q_FIND_INVENTORY_ITEM = `
  query FindInventoryItem($businessId: UUID!, $branchId: UUID!, $productId: UUID!) {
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
      businessId
      branchId
      productId
      quantityOnHand
      reservedQuantity
      reorderLevel
    }
  }
`;

const Q_VERIFY_BRANCH_AND_PRODUCT = `
  query VerifyBranchAndProduct($branchId: UUID!, $productId: UUID!) {
    branch(id: $branchId) {
      id
      businessId
      code
      name
      isActive
    }
    product(id: $productId) {
      id
      businessId
      branchId
      name
      sku
      isActive
    }
  }
`;

const Q_VERIFY_TRANSFER_ENTITIES = `
  query VerifyTransferEntities($sourceBranchId: UUID!, $destinationBranchId: UUID!, $productId: UUID!) {
    sourceBranch: branch(id: $sourceBranchId) {
      id
      businessId
      code
      name
    }
    destinationBranch: branch(id: $destinationBranchId) {
      id
      businessId
      code
      name
    }
    product(id: $productId) {
      id
      businessId
      name
      sku
    }
  }
`;

const M_INSERT_INVENTORY_AND_MOVEMENT = `
  mutation InsertInventoryAndMovement(
    $itemId: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $productId: UUID!
    $quantityOnHand: Int!
    $reservedQuantity: Int!
    $reorderLevel: Int!
    $userId: UUID
    $movementType: String!
    $quantityChange: Int!
    $quantityBefore: Int!
    $quantityAfter: Int!
    $reason: String
    $referenceId: UUID
  ) {
    inventoryItem_insert(
      data: {
        id: $itemId
        businessId: $businessId
        branchId: $branchId
        productId: $productId
        quantityOnHand: $quantityOnHand
        reservedQuantity: $reservedQuantity
        reorderLevel: $reorderLevel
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

const M_UPDATE_INVENTORY_AND_MOVEMENT = `
  mutation UpdateInventoryAndMovement(
    $itemId: UUID!
    $businessId: UUID!
    $branchId: UUID!
    $productId: UUID!
    $quantityOnHand: Int!
    $reservedQuantity: Int!
    $reorderLevel: Int!
    $updatedAt: Timestamp!
    $userId: UUID
    $movementType: String!
    $quantityChange: Int!
    $quantityBefore: Int!
    $quantityAfter: Int!
    $reason: String
    $referenceId: UUID
  ) {
    inventoryItem_update(
      id: $itemId
      data: {
        quantityOnHand: $quantityOnHand
        reservedQuantity: $reservedQuantity
        reorderLevel: $reorderLevel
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

const Q_LIST_TRANSFERS = `
  query ListStockTransfers($businessId: UUID!) {
    stockTransfers(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      sourceBranchId
      destinationBranchId
      productId
      requestedByUserId
      confirmedByUserId
      quantity
      status
      notes
      confirmedAt
      createdAt
      updatedAt
      sourceBranch {
        id
        code
        name
      }
      destinationBranch {
        id
        code
        name
      }
      product {
        id
        name
        sku
      }
      requestedBy {
        id
        fullName
      }
      confirmedBy {
        id
        fullName
      }
    }
  }
`;

const Q_GET_TRANSFER = `
  query GetStockTransfer($id: UUID!) {
    stockTransfer(id: $id) {
      id
      businessId
      sourceBranchId
      destinationBranchId
      productId
      requestedByUserId
      confirmedByUserId
      quantity
      status
      notes
      confirmedAt
      createdAt
      updatedAt
    }
  }
`;

const M_CREATE_PENDING_TRANSFER = `
  mutation CreatePendingTransfer(
    $transferId: UUID!
    $businessId: UUID!
    $sourceBranchId: UUID!
    $destinationBranchId: UUID!
    $productId: UUID!
    $requestedByUserId: UUID
    $quantity: Int!
    $notes: String
    $sourceItemId: UUID!
    $newReservedQuantity: Int!
    $updatedAt: Timestamp!
  ) {
    stockTransfer_insert(
      data: {
        id: $transferId
        businessId: $businessId
        sourceBranchId: $sourceBranchId
        destinationBranchId: $destinationBranchId
        productId: $productId
        requestedByUserId: $requestedByUserId
        quantity: $quantity
        status: "PENDING"
        notes: $notes
      }
    )
    inventoryItem_update(
      id: $sourceItemId
      data: {
        reservedQuantity: $newReservedQuantity
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_UPDATE_TRANSFER_STATUS = `
  mutation UpdateTransferStatus(
    $transferId: UUID!
    $status: String!
    $confirmedByUserId: UUID
    $confirmedAt: Timestamp
    $updatedAt: Timestamp!
  ) {
    stockTransfer_update(
      id: $transferId
      data: {
        status: $status
        confirmedByUserId: $confirmedByUserId
        confirmedAt: $confirmedAt
        updatedAt: $updatedAt
      }
    )
  }
`;

const M_UPDATE_RESERVED_ONLY = `
  mutation UpdateReservedOnly($itemId: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!) {
    inventoryItem_update(
      id: $itemId
      data: {
        reservedQuantity: $reservedQuantity
        updatedAt: $updatedAt
      }
    )
  }
`;

const Q_LIST_MOVEMENTS = `
  query ListStockMovements($businessId: UUID!) {
    stockMovements(where: { businessId: { eq: $businessId } }) {
      id
      businessId
      branchId
      productId
      userId
      movementType
      quantityChange
      quantityBefore
      quantityAfter
      reason
      referenceId
      createdAt
      branch {
        id
        code
        name
      }
      product {
        id
        name
        sku
      }
      user {
        id
        fullName
        email
      }
    }
  }
`;

export function getInventoryPermissionsForSession(session) {
  const perms = session?.user?.permissions || [];
  const canRead =
    hasPermission(perms, "inventory:read") || hasPermission(perms, "inventory:write");
  const canWrite = hasPermission(perms, "inventory:write");
  const role = session?.user?.role;
  const isBusinessWide =
    role === USER_ROLES.BUSINESS_OWNER || role === USER_ROLES.BUSINESS_ADMIN;
  return { canRead, canWrite, isBusinessWide };
}

function normalizeInventoryItem(item) {
  const onHand = Number(item.quantityOnHand || 0);
  const reserved = Number(item.reservedQuantity || 0);
  const available = onHand - reserved;
  const reorderLevel = Number(item.reorderLevel || 0);
  const isLowStock = reorderLevel > 0 && available <= reorderLevel;
  return {
    ...item,
    quantityOnHand: onHand,
    reservedQuantity: reserved,
    availableQuantity: available,
    reorderLevel,
    isLowStock,
  };
}

export async function listInventoryOverview(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_INVENTORY_OVERVIEW, { businessId });
  let items = (data?.inventoryItems || []).map(normalizeInventoryItem);
  const branches = data?.branches || [];
  const products = data?.products || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    items = items.filter((i) => allowed.has(i.branchId));
  }

  const summary = {
    totalSkus: items.length,
    totalOnHand: items.reduce((s, i) => s + i.quantityOnHand, 0),
    totalReserved: items.reduce((s, i) => s + i.reservedQuantity, 0),
    totalAvailable: items.reduce((s, i) => s + i.availableQuantity, 0),
    lowStockCount: items.filter((i) => i.isLowStock).length,
  };

  const search = String(options.search || "").trim().toLowerCase();
  if (search) {
    items = items.filter((i) =>
      [i.product?.name, i.product?.sku, i.product?.barcode, i.branch?.name, i.branch?.code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(search))
    );
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    items = items.filter((i) => i.branchId === branchId);
  }

  if (options.lowStockOnly) {
    items = items.filter((i) => i.isLowStock);
  }

  items.sort((a, b) =>
    String(a.product?.name || "").localeCompare(String(b.product?.name || ""))
  );

  return {
    items,
    summary,
    branches:
      options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)
        ? branches.filter((b) => options.authorizedBranchIds.includes(b.id))
        : branches,
    products,
  };
}

export function validateAdjustmentPayload(body) {
  const allowed = new Set(["branchId", "productId", "type", "quantity", "reorderLevel", "reason"]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid adjustment payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in adjustment payload." };
  }

  const branchId = String(body.branchId || "").trim();
  const productId = String(body.productId || "").trim();
  if (!isValidUuid(branchId) || !isValidUuid(productId)) {
    return { valid: false, message: "Valid branchId and productId are required." };
  }

  const type = String(body.type || "").trim().toUpperCase();
  if (!["ADD", "REMOVE", "REORDER_LEVEL"].includes(type)) {
    return { valid: false, message: "Adjustment type must be ADD, REMOVE, or REORDER_LEVEL." };
  }

  let quantity = 0;
  if (type === "ADD" || type === "REMOVE") {
    quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { valid: false, message: "Quantity must be a positive integer." };
    }
  }

  let reorderLevel = null;
  if (body.reorderLevel !== undefined && body.reorderLevel !== null && body.reorderLevel !== "") {
    reorderLevel = Number(body.reorderLevel);
    if (!Number.isInteger(reorderLevel) || reorderLevel < 0) {
      return { valid: false, message: "Reorder level must be a non-negative integer." };
    }
  }
  if (type === "REORDER_LEVEL" && reorderLevel === null) {
    return { valid: false, message: "Reorder level is required for REORDER_LEVEL updates." };
  }

  const reason = body.reason ? String(body.reason).trim() : "";
  if ((type === "ADD" || type === "REMOVE") && reason.length < 2) {
    return { valid: false, message: "Please provide a reason for the stock adjustment." };
  }
  if (reason.length > 255) {
    return { valid: false, message: "Reason cannot exceed 255 characters." };
  }

  return {
    valid: true,
    data: {
      branchId,
      productId,
      type,
      quantity,
      reorderLevel,
      reason: reason || "Reorder level updated",
    },
  };
}

export async function recordStockAdjustment(session, input) {
  const businessId = session.business.id;
  const rel = await executeAdminGraphql(Q_VERIFY_BRANCH_AND_PRODUCT, {
    branchId: input.branchId,
    productId: input.productId,
  });

  if (!rel?.branch || rel.branch.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Branch does not belong to this business." };
  }
  if (!rel?.product || rel.product.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Product does not belong to this business." };
  }

  const lockKey = `${businessId}:${input.branchId}:${input.productId}`;
  return withInventoryLock(lockKey, async () => {
    const found = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
      businessId,
      branchId: input.branchId,
      productId: input.productId,
    });
    const existing = found?.inventoryItems?.[0] || null;
    const beforeOnHand = existing ? Number(existing.quantityOnHand || 0) : 0;
    const reserved = existing ? Number(existing.reservedQuantity || 0) : 0;
    const currentReorder = existing ? Number(existing.reorderLevel || 0) : 0;
    const available = beforeOnHand - reserved;

    let delta = 0;
    let movementType = "ADJUSTMENT_IN";
    if (input.type === "ADD") {
      delta = input.quantity;
      movementType = "ADJUSTMENT_IN";
    } else if (input.type === "REMOVE") {
      if (available < input.quantity) {
        return {
          ok: false,
          status: 422,
          code: "INSUFFICIENT_STOCK",
          message: `Insufficient available stock. Available: ${available}, requested reduction: ${input.quantity}.`,
        };
      }
      delta = -input.quantity;
      movementType = "ADJUSTMENT_OUT";
    } else {
      movementType = "REORDER_LEVEL_UPDATE";
    }

    const afterOnHand = beforeOnHand + delta;
    const nextReorder = input.reorderLevel !== null ? input.reorderLevel : currentReorder;
    const now = new Date().toISOString();
    const itemId = existing?.id || crypto.randomUUID();

    if (!existing) {
      await executeAdminGraphql(M_INSERT_INVENTORY_AND_MOVEMENT, {
        itemId,
        businessId,
        branchId: input.branchId,
        productId: input.productId,
        quantityOnHand: afterOnHand,
        reservedQuantity: 0,
        reorderLevel: nextReorder,
        userId: session.user.id,
        movementType,
        quantityChange: delta,
        quantityBefore: beforeOnHand,
        quantityAfter: afterOnHand,
        reason: input.reason,
        referenceId: null,
      });
    } else {
      await executeAdminGraphql(M_UPDATE_INVENTORY_AND_MOVEMENT, {
        itemId,
        businessId,
        branchId: input.branchId,
        productId: input.productId,
        quantityOnHand: afterOnHand,
        reservedQuantity: reserved,
        reorderLevel: nextReorder,
        updatedAt: now,
        userId: session.user.id,
        movementType,
        quantityChange: delta,
        quantityBefore: beforeOnHand,
        quantityAfter: afterOnHand,
        reason: input.reason,
        referenceId: null,
      });
    }

    const refreshed = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
      businessId,
      branchId: input.branchId,
      productId: input.productId,
    });
    const updatedItem = normalizeInventoryItem(refreshed.inventoryItems[0]);
    if (updatedItem.isLowStock) {
      await emitBusinessNotifications({
        businessId,
        branchId: input.branchId,
        type: "LOW_STOCK",
        title: `Low stock alert: ${updatedItem.product?.name || "Product"}`,
        message: `Available stock dropped to ${updatedItem.availableQuantity} (reorder level: ${updatedItem.reorderLevel}).`,
        referenceType: "PRODUCT",
        referenceId: input.productId,
        actionUrl: "/dashboard/inventory",
      });
      Promise.all([
        import("@/lib/messaging/configStore"),
        import("@/lib/messaging/engine"),
      ])
        .then(async ([{ getBusinessMessagingConfig }, { dispatchNotificationEvent }]) => {
          const bundle = await getBusinessMessagingConfig(businessId, { includeSecrets: false });
          const phones = bundle.config?.preferences?.alertPhones || [];
          for (const phone of phones) {
            await dispatchNotificationEvent({
              businessId,
              branchId: input.branchId,
              eventKey: "LOW_STOCK_ALERT",
              recipientPhone: phone,
              recipientName: "Store Manager",
              variables: {
                branchName: updatedItem.branch?.name || "Branch",
                productName: updatedItem.product?.name || "Product",
                availableQuantity: String(updatedItem.availableQuantity),
                reorderLevel: String(updatedItem.reorderLevel),
              },
              referenceType: "PRODUCT",
              referenceId: input.productId,
              idempotencyKey: `low-stock:${input.branchId}:${input.productId}:${new Date().toISOString().slice(0, 10)}:${phone.slice(-6)}`,
              actorUserId: session.user?.id || null,
            });
          }
        })
        .catch(() => null);
    }
    return {
      ok: true,
      item: updatedItem,
    };
  });
}

export function validateTransferPayload(body) {
  const allowed = new Set([
    "sourceBranchId",
    "destinationBranchId",
    "productId",
    "quantity",
    "notes",
    "confirmImmediately",
  ]);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Invalid transfer payload." };
  }
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in transfer payload." };
  }

  const sourceBranchId = String(body.sourceBranchId || "").trim();
  const destinationBranchId = String(body.destinationBranchId || "").trim();
  const productId = String(body.productId || "").trim();
  if (!isValidUuid(sourceBranchId) || !isValidUuid(destinationBranchId) || !isValidUuid(productId)) {
    return { valid: false, message: "Valid sourceBranchId, destinationBranchId, and productId are required." };
  }
  if (sourceBranchId === destinationBranchId) {
    return { valid: false, message: "Source and destination branches must be different." };
  }

  const quantity = Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { valid: false, message: "Transfer quantity must be a positive integer." };
  }

  const notes = body.notes ? String(body.notes).trim() : "";
  if (notes.length > 255) {
    return { valid: false, message: "Notes cannot exceed 255 characters." };
  }

  return {
    valid: true,
    data: {
      sourceBranchId,
      destinationBranchId,
      productId,
      quantity,
      notes: notes || null,
      confirmImmediately: Boolean(body.confirmImmediately),
    },
  };
}

export async function listStockTransfers(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_TRANSFERS, { businessId });
  let transfers = data?.stockTransfers || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    transfers = transfers.filter(
      (t) => allowed.has(t.sourceBranchId) || allowed.has(t.destinationBranchId)
    );
  }

  transfers.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return transfers;
}

async function applyTransferCompletion(businessId, transfer, confirmedByUserId) {
  const srcLock = `${businessId}:${transfer.sourceBranchId}:${transfer.productId}`;
  const dstLock = `${businessId}:${transfer.destinationBranchId}:${transfer.productId}`;
  const [firstLock, secondLock] = [srcLock, dstLock].sort();

  return withInventoryLock(firstLock, () =>
    withInventoryLock(secondLock, async () => {
      const [srcFound, dstFound] = await Promise.all([
        executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
          businessId,
          branchId: transfer.sourceBranchId,
          productId: transfer.productId,
        }),
        executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
          businessId,
          branchId: transfer.destinationBranchId,
          productId: transfer.productId,
        }),
      ]);

      const srcItem = srcFound?.inventoryItems?.[0] || null;
      if (!srcItem) {
        return { ok: false, status: 422, code: "INSUFFICIENT_STOCK", message: "Source branch has no stock for this product." };
      }

      const srcBefore = Number(srcItem.quantityOnHand || 0);
      const srcReserved = Number(srcItem.reservedQuantity || 0);
      if (srcBefore < transfer.quantity || srcReserved < transfer.quantity) {
        return {
          ok: false,
          status: 422,
          code: "INSUFFICIENT_STOCK",
          message: "Source branch stock is insufficient to confirm transfer.",
        };
      }

      const now = new Date().toISOString();
      const srcAfter = srcBefore - transfer.quantity;
      const nextSrcReserved = Math.max(0, srcReserved - transfer.quantity);

      await executeAdminGraphql(M_UPDATE_INVENTORY_AND_MOVEMENT, {
        itemId: srcItem.id,
        businessId,
        branchId: transfer.sourceBranchId,
        productId: transfer.productId,
        quantityOnHand: srcAfter,
        reservedQuantity: nextSrcReserved,
        reorderLevel: Number(srcItem.reorderLevel || 0),
        updatedAt: now,
        userId: confirmedByUserId,
        movementType: "TRANSFER_OUT",
        quantityChange: -transfer.quantity,
        quantityBefore: srcBefore,
        quantityAfter: srcAfter,
        reason: transfer.notes || "Inter-branch stock transfer out",
        referenceId: transfer.id,
      });

      const dstItem = dstFound?.inventoryItems?.[0] || null;
      const dstBefore = dstItem ? Number(dstItem.quantityOnHand || 0) : 0;
      const dstAfter = dstBefore + transfer.quantity;

      if (!dstItem) {
        await executeAdminGraphql(M_INSERT_INVENTORY_AND_MOVEMENT, {
          itemId: crypto.randomUUID(),
          businessId,
          branchId: transfer.destinationBranchId,
          productId: transfer.productId,
          quantityOnHand: dstAfter,
          reservedQuantity: 0,
          reorderLevel: 0,
          userId: confirmedByUserId,
          movementType: "TRANSFER_IN",
          quantityChange: transfer.quantity,
          quantityBefore: dstBefore,
          quantityAfter: dstAfter,
          reason: transfer.notes || "Inter-branch stock transfer in",
          referenceId: transfer.id,
        });
      } else {
        await executeAdminGraphql(M_UPDATE_INVENTORY_AND_MOVEMENT, {
          itemId: dstItem.id,
          businessId,
          branchId: transfer.destinationBranchId,
          productId: transfer.productId,
          quantityOnHand: dstAfter,
          reservedQuantity: Number(dstItem.reservedQuantity || 0),
          reorderLevel: Number(dstItem.reorderLevel || 0),
          updatedAt: now,
          userId: confirmedByUserId,
          movementType: "TRANSFER_IN",
          quantityChange: transfer.quantity,
          quantityBefore: dstBefore,
          quantityAfter: dstAfter,
          reason: transfer.notes || "Inter-branch stock transfer in",
          referenceId: transfer.id,
        });
      }

      await executeAdminGraphql(M_UPDATE_TRANSFER_STATUS, {
        transferId: transfer.id,
        status: "COMPLETED",
        confirmedByUserId,
        confirmedAt: now,
        updatedAt: now,
      });

      const updated = await executeAdminGraphql(Q_GET_TRANSFER, { id: transfer.id });
      return { ok: true, transfer: updated.stockTransfer };
    })
  );
}

export async function createStockTransfer(session, input) {
  const businessId = session.business.id;
  const rel = await executeAdminGraphql(Q_VERIFY_TRANSFER_ENTITIES, {
    sourceBranchId: input.sourceBranchId,
    destinationBranchId: input.destinationBranchId,
    productId: input.productId,
  });

  if (!rel?.sourceBranch || rel.sourceBranch.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Source branch does not belong to this business." };
  }
  if (!rel?.destinationBranch || rel.destinationBranch.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Destination branch does not belong to this business." };
  }
  if (!rel?.product || rel.product.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Product does not belong to this business." };
  }

  const srcLock = `${businessId}:${input.sourceBranchId}:${input.productId}`;
  const createdTransfer = await withInventoryLock(srcLock, async () => {
    const srcFound = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
      businessId,
      branchId: input.sourceBranchId,
      productId: input.productId,
    });
    const srcItem = srcFound?.inventoryItems?.[0] || null;
    const onHand = srcItem ? Number(srcItem.quantityOnHand || 0) : 0;
    const reserved = srcItem ? Number(srcItem.reservedQuantity || 0) : 0;
    const available = onHand - reserved;

    if (!srcItem || available < input.quantity) {
      return {
        ok: false,
        status: 422,
        code: "INSUFFICIENT_STOCK",
        message: `Insufficient available stock at source branch. Available: ${available}, requested: ${input.quantity}.`,
      };
    }

    const transferId = crypto.randomUUID();
    const now = new Date().toISOString();
    await executeAdminGraphql(M_CREATE_PENDING_TRANSFER, {
      transferId,
      businessId,
      sourceBranchId: input.sourceBranchId,
      destinationBranchId: input.destinationBranchId,
      productId: input.productId,
      requestedByUserId: session.user.id,
      quantity: input.quantity,
      notes: input.notes,
      sourceItemId: srcItem.id,
      newReservedQuantity: reserved + input.quantity,
      updatedAt: now,
    });

    const tData = await executeAdminGraphql(Q_GET_TRANSFER, { id: transferId });
    return { ok: true, transfer: tData.stockTransfer };
  });

  if (!createdTransfer.ok) return createdTransfer;
  if (input.confirmImmediately) {
    return applyTransferCompletion(businessId, createdTransfer.transfer, session.user.id);
  }
  return createdTransfer;
}

export async function processStockTransferAction(session, transferId, action) {
  const businessId = session.business.id;
  const tData = await executeAdminGraphql(Q_GET_TRANSFER, { id: transferId });
  const transfer = tData?.stockTransfer || null;

  if (!transfer) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Stock transfer not found." };
  }
  if (transfer.businessId !== businessId) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "You do not have access to this stock transfer." };
  }
  const perms = getInventoryPermissionsForSession(session);
  if (!perms.isBusinessWide) {
    const allowed = new Set((session.authorizedBranches || []).map((b) => b.id));
    if (!allowed.has(transfer.sourceBranchId) && !allowed.has(transfer.destinationBranchId)) {
      return { ok: false, status: 403, code: "FORBIDDEN", message: "You do not have branch access to this stock transfer." };
    }
  }
  if (transfer.status !== "PENDING") {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: `Transfer is already ${transfer.status}.`,
    };
  }

  if (action === "CONFIRM") {
    return applyTransferCompletion(businessId, transfer, session.user.id);
  }

  if (action === "CANCEL") {
    const srcLock = `${businessId}:${transfer.sourceBranchId}:${transfer.productId}`;
    return withInventoryLock(srcLock, async () => {
      const srcFound = await executeAdminGraphql(Q_FIND_INVENTORY_ITEM, {
        businessId,
        branchId: transfer.sourceBranchId,
        productId: transfer.productId,
      });
      const srcItem = srcFound?.inventoryItems?.[0] || null;
      const now = new Date().toISOString();

      if (srcItem) {
        const nextReserved = Math.max(
          0,
          Number(srcItem.reservedQuantity || 0) - transfer.quantity
        );
        await executeAdminGraphql(M_UPDATE_RESERVED_ONLY, {
          itemId: srcItem.id,
          reservedQuantity: nextReserved,
          updatedAt: now,
        });
      }

      await executeAdminGraphql(M_UPDATE_TRANSFER_STATUS, {
        transferId: transfer.id,
        status: "CANCELLED",
        confirmedByUserId: session.user.id,
        confirmedAt: now,
        updatedAt: now,
      });

      const updated = await executeAdminGraphql(Q_GET_TRANSFER, { id: transfer.id });
      return { ok: true, transfer: updated.stockTransfer };
    });
  }

  return { ok: false, status: 422, code: "VALIDATION_ERROR", message: "Action must be CONFIRM or CANCEL." };
}

export async function listStockMovements(businessId, options = {}) {
  const data = await executeAdminGraphql(Q_LIST_MOVEMENTS, { businessId });
  let movements = data?.stockMovements || [];

  if (options.restrictToAuthorized && Array.isArray(options.authorizedBranchIds)) {
    const allowed = new Set(options.authorizedBranchIds);
    movements = movements.filter((m) => allowed.has(m.branchId));
  }

  const branchId = String(options.branchId || "all").trim();
  if (branchId && branchId !== "all") {
    movements = movements.filter((m) => m.branchId === branchId);
  }

  const movementType = String(options.movementType || "ALL").trim().toUpperCase();
  if (movementType && movementType !== "ALL") {
    movements = movements.filter((m) => m.movementType === movementType);
  }

  movements.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const pageSize = Math.min(Math.max(Number(options.pageSize) || 15, 1), 50);
  const totalCount = movements.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(Number(options.page) || 1, 1), totalPages);
  const offset = (page - 1) * pageSize;

  return {
    movements: movements.slice(offset, offset + pageSize),
    pagination: { page, pageSize, totalCount, totalPages },
  };
}
