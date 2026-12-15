import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

// In-process per-(businessId, branchId) mutex queue to serialize concurrent
// storefront checkouts and prevent race-condition overselling.
const branchLocks = new Map();

export async function withBranchInventoryLock(businessId, branchId, task) {
  const key = `${businessId}:${branchId}`;
  const prev = branchLocks.get(key) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  branchLocks.set(key, prev.then(() => next));

  try {
    await prev;
    return await task();
  } finally {
    release();
    if (branchLocks.get(key) === next) {
      branchLocks.delete(key);
    }
  }
}

export async function checkBranchInventoryAvailability({
  businessId,
  branchId,
  items,
}) {
  const res = await executeAdminGraphql(
    `query CheckBranchInventory($businessId: UUID!, $branchId: UUID!) {
      inventoryItems(
        where: {
          _and: [
            { businessId: { eq: $businessId } }
            { branchId: { eq: $branchId } }
          ]
        }
        limit: 1000
      ) {
        id
        productId
        quantityOnHand
        reservedQuantity
      }
    }`,
    { businessId, branchId }
  );

  const invByProduct = new Map(
    (res?.inventoryItems || []).map((inv) => [inv.productId, inv])
  );

  for (const item of items) {
    const product = item.product;
    const allowBackorder = product?.availabilityMode === "ALLOW_BACKORDER";
    const inv = invByProduct.get(product.id);
    const onHand = Number(inv?.quantityOnHand || 0);
    const reserved = Number(inv?.reservedQuantity || 0);
    const available = Math.max(0, onHand - reserved);

    if (!allowBackorder && available < item.quantity) {
      return {
        ok: false,
        status: 409,
        error: `Insufficient stock for ${product.name}. Available: ${available}`,
      };
    }
  }

  return { ok: true, invByProduct };
}

export async function reserveOnlineOrderStock({
  businessId,
  branchId,
  saleOrderId,
  orderNumber,
  items,
  invByProduct,
  userId = null,
}) {
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  for (const item of items) {
    const inv = invByProduct?.get(item.product.id);
    const onHand = Number(inv?.quantityOnHand || 0);
    const currentReserved = Number(inv?.reservedQuantity || 0);
    const available = Math.max(0, onHand - currentReserved);
    const reserveQty =
      item.product?.availabilityMode === "ALLOW_BACKORDER"
        ? Math.min(item.quantity, available)
        : item.quantity;

    if (inv?.id && reserveQty > 0) {
      await executeAdminGraphql(
        `mutation ReserveOnlineInventoryItem(
          $id: UUID!,
          $reservedQuantity: Int!,
          $updatedAt: Timestamp!
        ) {
          inventoryItem_update(
            id: $id
            data: {
              reservedQuantity: $reservedQuantity
              updatedAt: $updatedAt
            }
          )
        }`,
        {
          id: inv.id,
          reservedQuantity: currentReserved + reserveQty,
          updatedAt: nowIso,
        }
      );

      await executeAdminGraphql(
        `mutation RecordOnlineReserveMovement(
          $businessId: UUID!,
          $branchId: UUID!,
          $productId: UUID!,
          $userId: UUID,
          $quantityBefore: Int!,
          $quantityAfter: Int!,
          $reason: String!,
          $referenceId: UUID!
        ) {
          stockMovement_insert(
            data: {
              businessId: $businessId
              branchId: $branchId
              productId: $productId
              userId: $userId
              movementType: "ONLINE_RESERVE"
              quantityChange: 0
              quantityBefore: $quantityBefore
              quantityAfter: $quantityAfter
              reason: $reason
              referenceId: $referenceId
            }
          )
        }`,
        {
          businessId,
          branchId,
          productId: item.product.id,
          userId,
          quantityBefore: onHand,
          quantityAfter: onHand,
          reason: `Online order reserved (${reserveQty} units): ${orderNumber}`,
          referenceId: saleOrderId,
        }
      ).catch(() => null);
    }

    if (item.saleItemId && reserveQty > 0) {
      await executeAdminGraphql(
        `mutation CreateInventoryReservation(
          $businessId: UUID!
          $branchId: UUID!
          $productId: UUID!
          $saleOrderId: UUID!
          $saleItemId: UUID!
          $quantity: Int!
          $expiresAt: Timestamp
        ) {
          inventoryReservation_insert(data: {
            businessId: $businessId
            branchId: $branchId
            productId: $productId
            saleOrderId: $saleOrderId
            saleItemId: $saleItemId
            quantity: $quantity
            status: "ACTIVE"
            expiresAt: $expiresAt
          })
        }`,
        {
          businessId,
          branchId,
          productId: item.product.id,
          saleOrderId,
          saleItemId: item.saleItemId,
          quantity: reserveQty,
          expiresAt,
        }
      );
    }
  }
}

async function getActiveReservationsForOrder(businessId, saleOrderId) {
  const res = await executeAdminGraphql(
    `query GetActiveOrderReservations($businessId: UUID!, $saleOrderId: UUID!) {
      inventoryReservations(
        where: {
          _and: [
            { businessId: { eq: $businessId } }
            { saleOrderId: { eq: $saleOrderId } }
            { status: { eq: "ACTIVE" } }
          ]
        }
      ) {
        id
        branchId
        productId
        quantity
      }
      inventoryItems(where: { businessId: { eq: $businessId } }, limit: 1000) {
        id
        branchId
        productId
        quantityOnHand
        reservedQuantity
      }
    }`,
    { businessId, saleOrderId }
  );

  const reservations = res?.inventoryReservations || [];
  const invMap = new Map(
    (res?.inventoryItems || []).map((i) => [`${i.branchId}:${i.productId}`, i])
  );
  return { reservations, invMap };
}

export async function consumeOnlineOrderStock({
  businessId,
  saleOrderId,
  orderNumber,
  userId = null,
}) {
  const { reservations, invMap } = await getActiveReservationsForOrder(
    businessId,
    saleOrderId
  );
  if (reservations.length === 0) return { consumedCount: 0 };

  const nowIso = new Date().toISOString();
  for (const r of reservations) {
    const qty = Math.max(0, Number(r.quantity || 0));
    const inv = invMap.get(`${r.branchId}:${r.productId}`);
    if (inv?.id && qty > 0) {
      const beforeOnHand = Number(inv.quantityOnHand || 0);
      const afterOnHand = Math.max(0, beforeOnHand - qty);
      const afterReserved = Math.max(0, Number(inv.reservedQuantity || 0) - qty);
      inv.quantityOnHand = afterOnHand;
      inv.reservedQuantity = afterReserved;

      await executeAdminGraphql(
        `mutation ConsumeOnlineInventoryItem(
          $id: UUID!,
          $quantityOnHand: Int!,
          $reservedQuantity: Int!,
          $updatedAt: Timestamp!
        ) {
          inventoryItem_update(
            id: $id
            data: {
              quantityOnHand: $quantityOnHand
              reservedQuantity: $reservedQuantity
              updatedAt: $updatedAt
            }
          )
        }`,
        {
          id: inv.id,
          quantityOnHand: afterOnHand,
          reservedQuantity: afterReserved,
          updatedAt: nowIso,
        }
      );

      await executeAdminGraphql(
        `mutation RecordOnlineSaleMovement(
          $businessId: UUID!,
          $branchId: UUID!,
          $productId: UUID!,
          $userId: UUID,
          $quantityChange: Int!,
          $quantityBefore: Int!,
          $quantityAfter: Int!,
          $reason: String!,
          $referenceId: UUID!
        ) {
          stockMovement_insert(
            data: {
              businessId: $businessId
              branchId: $branchId
              productId: $productId
              userId: $userId
              movementType: "ONLINE_SALE"
              quantityChange: $quantityChange
              quantityBefore: $quantityBefore
              quantityAfter: $quantityAfter
              reason: $reason
              referenceId: $referenceId
            }
          )
        }`,
        {
          businessId,
          branchId: r.branchId,
          productId: r.productId,
          userId,
          quantityChange: -(beforeOnHand - afterOnHand),
          quantityBefore: beforeOnHand,
          quantityAfter: afterOnHand,
          reason: `Online order delivered: ${orderNumber}`,
          referenceId: saleOrderId,
        }
      ).catch(() => null);
    }

    await executeAdminGraphql(
      `mutation MarkReservationConsumed($id: UUID!, $updatedAt: Timestamp!) {
        inventoryReservation_update(
          id: $id
          data: { status: "CONSUMED", updatedAt: $updatedAt }
        )
      }`,
      { id: r.id, updatedAt: nowIso }
    );
  }

  return { consumedCount: reservations.length };
}

export async function releaseOnlineOrderStock({
  businessId,
  saleOrderId,
  orderNumber,
  userId = null,
  reasonLabel = "Online order cancelled",
}) {
  const { reservations, invMap } = await getActiveReservationsForOrder(
    businessId,
    saleOrderId
  );
  if (reservations.length === 0) return { releasedCount: 0 };

  const nowIso = new Date().toISOString();
  for (const r of reservations) {
    const qty = Math.max(0, Number(r.quantity || 0));
    const inv = invMap.get(`${r.branchId}:${r.productId}`);
    if (inv?.id && qty > 0) {
      const onHand = Number(inv.quantityOnHand || 0);
      const afterReserved = Math.max(0, Number(inv.reservedQuantity || 0) - qty);
      inv.reservedQuantity = afterReserved;

      await executeAdminGraphql(
        `mutation ReleaseOnlineInventoryItem(
          $id: UUID!,
          $reservedQuantity: Int!,
          $updatedAt: Timestamp!
        ) {
          inventoryItem_update(
            id: $id
            data: {
              reservedQuantity: $reservedQuantity
              updatedAt: $updatedAt
            }
          )
        }`,
        {
          id: inv.id,
          reservedQuantity: afterReserved,
          updatedAt: nowIso,
        }
      );

      await executeAdminGraphql(
        `mutation RecordOnlineReleaseMovement(
          $businessId: UUID!,
          $branchId: UUID!,
          $productId: UUID!,
          $userId: UUID,
          $quantityBefore: Int!,
          $quantityAfter: Int!,
          $reason: String!,
          $referenceId: UUID!
        ) {
          stockMovement_insert(
            data: {
              businessId: $businessId
              branchId: $branchId
              productId: $productId
              userId: $userId
              movementType: "ONLINE_RELEASE"
              quantityChange: 0
              quantityBefore: $quantityBefore
              quantityAfter: $quantityAfter
              reason: $reason
              referenceId: $referenceId
            }
          )
        }`,
        {
          businessId,
          branchId: r.branchId,
          productId: r.productId,
          userId,
          quantityBefore: onHand,
          quantityAfter: onHand,
          reason: `${reasonLabel} (${qty} units released): ${orderNumber}`,
          referenceId: saleOrderId,
        }
      ).catch(() => null);
    }

    await executeAdminGraphql(
      `mutation MarkReservationReleased($id: UUID!, $updatedAt: Timestamp!) {
        inventoryReservation_update(
          id: $id
          data: { status: "RELEASED", updatedAt: $updatedAt }
        )
      }`,
      { id: r.id, updatedAt: nowIso }
    );
  }

  return { releasedCount: reservations.length };
}

export async function reconcileStorefrontReservations(businessId) {
  const res = await executeAdminGraphql(
    `query ReconcileBusinessReservations($businessId: UUID!) {
      inventoryReservations(
        where: {
          _and: [
            { businessId: { eq: $businessId } }
            { status: { eq: "ACTIVE" } }
          ]
        }
      ) {
        id
        branchId
        productId
        quantity
      }
      inventoryItems(where: { businessId: { eq: $businessId } }, limit: 1000) {
        id
        branchId
        productId
        reservedQuantity
      }
    }`,
    { businessId }
  );

  const expectedReserved = new Map();
  for (const r of res?.inventoryReservations || []) {
    const key = `${r.branchId}:${r.productId}`;
    expectedReserved.set(key, (expectedReserved.get(key) || 0) + Number(r.quantity || 0));
  }

  let updatedItems = 0;
  const nowIso = new Date().toISOString();
  for (const inv of res?.inventoryItems || []) {
    const key = `${inv.branchId}:${inv.productId}`;
    const expected = expectedReserved.get(key) || 0;
    const current = Number(inv.reservedQuantity || 0);
    if (expected !== current) {
      await executeAdminGraphql(
        `mutation SyncReservedQuantity($id: UUID!, $reservedQuantity: Int!, $updatedAt: Timestamp!) {
          inventoryItem_update(
            id: $id
            data: { reservedQuantity: $reservedQuantity, updatedAt: $updatedAt }
          )
        }`,
        { id: inv.id, reservedQuantity: expected, updatedAt: nowIso }
      );
      updatedItems += 1;
    }
  }

  return {
    activeReservations: (res?.inventoryReservations || []).length,
    updatedItems,
  };
}
