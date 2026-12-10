import { extractStateFromGstin, normalizeIndianState } from "./gst-validator";

/**
 * Statutory Indian GST Place-of-Supply Engine:
 * - POS_COUNTER (Goods, Sec 10(1)(c)): Location where goods are handed over = supplierState.
 * - DELIVERY / DISPATCH (Goods):
 *     - Bill-To / Ship-To (Sec 10(1)(b)): Principal place of business of 3rd person (billToState).
 *     - Movement of goods (Sec 10(1)(a)): State where movement terminates (deliveryState / customerState).
 * - EXPORT / SEZ (Sec 16 IGST Act): LUT_BOND = zero-rated inter-state; IGST_PAID = IGST inter-state.
 * - DISTINCT_PERSON (Sec 25(4) / Sec 7 IGST Act): Branch/stock transfers between different GSTINs of same PAN.
 * - SERVICES (Sec 12 IGST Act):
 *     - Immovable property / Lodging (Sec 12(3)): Location of property (serviceLocationState).
 *     - Restaurant / Personal grooming / Training (Sec 12(4)/(5)): Location of actual performance.
 *     - General B2B/B2C services (Sec 12(2)): Registered recipient location / address on record, else supplierState.
 * - PURCHASE (Inward supply): Place of supply is receiving branch state vs vendor state.
 */
export function determinePlaceOfSupply({
  transactionType = "POS_COUNTER",
  itemType = "GOODS",
  serviceSubType = "GENERAL",
  supplierState = null,
  supplierGstin = null,
  deliveryState = null,
  billToState = null,
  customerState = null,
  recipientGstin = null,
  serviceLocationState = null,
  explicitPlaceOfSupplyState = null,
  exportDocType = "LUT_BOND",
  exportDocNumber = null,
} = {}) {
  const normalizedType = String(transactionType || "POS_COUNTER")
    .trim()
    .toUpperCase();
  const normalizedItemType = String(itemType || "GOODS").trim().toUpperCase();

  // 1. Export / SEZ Supplies (Section 16 IGST Act)
  if (normalizedType === "EXPORT" || normalizedType === "SEZ_SUPPLY") {
    const normDocType = String(exportDocType || "LUT_BOND").trim().toUpperCase();
    const isLutZeroRated = normDocType !== "IGST_PAID";
    return {
      transactionType: "EXPORT",
      itemType: normalizedItemType,
      exportDocType: isLutZeroRated ? "LUT_BOND" : "IGST_PAID",
      exportDocNumber: exportDocNumber ? String(exportDocNumber).trim() : null,
      placeOfSupplyState: normalizeIndianState(
        explicitPlaceOfSupplyState || deliveryState || customerState || "OUTSIDE INDIA",
        recipientGstin
      ),
      isZeroRatedSupply: isLutZeroRated,
      isDistinctPerson: false,
      supplyType: "INTER_STATE",
      ruleApplied: isLutZeroRated
        ? "IGST_SEC_16_LUT_ZERO_RATED"
        : "IGST_SEC_16_WITH_IGST",
    };
  }

  const normalizedSupplier = normalizeIndianState(supplierState, supplierGstin);

  // 2. Distinct-Person Supply between two GSTINs of the same entity (Sec 25(4) CGST Act)
  if (normalizedType === "DISTINCT_PERSON") {
    const posState = normalizeIndianState(
      explicitPlaceOfSupplyState || deliveryState || billToState || normalizedSupplier,
      recipientGstin
    );
    const sameGstin =
      supplierGstin &&
      recipientGstin &&
      supplierGstin.trim().toUpperCase() === recipientGstin.trim().toUpperCase();
    const isInterState =
      !sameGstin &&
      Boolean(normalizedSupplier && posState) &&
      normalizedSupplier !== posState;

    return {
      transactionType: "DISTINCT_PERSON",
      itemType: normalizedItemType,
      placeOfSupplyState: posState,
      isZeroRatedSupply: false,
      isDistinctPerson: true,
      supplyType: isInterState ? "INTER_STATE" : "INTRA_STATE",
      ruleApplied: "CGST_SEC_25_4_DISTINCT_PERSON_SUPPLY",
    };
  }

  // 3. Services Place of Supply (Section 12 IGST Act)
  if (normalizedItemType === "SERVICES") {
    const normSub = String(serviceSubType || "GENERAL").trim().toUpperCase();
    let posState = null;
    let ruleApplied = "IGST_SEC_12_2_GENERAL_SERVICE";

    if (explicitPlaceOfSupplyState) {
      posState = normalizeIndianState(explicitPlaceOfSupplyState, recipientGstin);
      ruleApplied = "EXPLICIT_PLACE_OF_SUPPLY";
    } else if (normSub === "IMMOVABLE_PROPERTY") {
      posState = normalizeIndianState(
        serviceLocationState || deliveryState || customerState || normalizedSupplier
      );
      ruleApplied = "IGST_SEC_12_3_IMMOVABLE_PROPERTY";
    } else if (normSub === "PERFORMANCE_BASED" || normSub === "RESTAURANT") {
      posState = normalizeIndianState(serviceLocationState || normalizedSupplier);
      ruleApplied = "IGST_SEC_12_4_PERFORMANCE_LOCATION";
    } else {
      posState = normalizeIndianState(
        extractStateFromGstin(recipientGstin) ||
          billToState ||
          customerState ||
          deliveryState ||
          normalizedSupplier
      );
      ruleApplied = "IGST_SEC_12_2_RECIPIENT_LOCATION";
    }

    const isInterState =
      Boolean(normalizedSupplier && posState) && normalizedSupplier !== posState;

    return {
      transactionType: normalizedType,
      itemType: "SERVICES",
      placeOfSupplyState: posState,
      isZeroRatedSupply: false,
      isDistinctPerson: false,
      supplyType: isInterState ? "INTER_STATE" : "INTRA_STATE",
      ruleApplied,
    };
  }

  // 4. Goods Place of Supply (Section 10 IGST Act)
  let posState = null;
  let ruleApplied = "CGST_SEC_10_1_C_COUNTER_DELIVERY";

  if (explicitPlaceOfSupplyState) {
    posState = normalizeIndianState(explicitPlaceOfSupplyState, recipientGstin);
    ruleApplied = "EXPLICIT_PLACE_OF_SUPPLY";
  } else if (normalizedType === "BILL_TO_SHIP_TO") {
    posState = normalizeIndianState(
      billToState || customerState || deliveryState || normalizedSupplier,
      recipientGstin
    );
    ruleApplied = "IGST_SEC_10_1_B_BILL_TO_SHIP_TO";
  } else if (normalizedType === "DELIVERY" || normalizedType === "DISPATCH") {
    if (billToState && String(billToState).trim()) {
      posState = normalizeIndianState(billToState, recipientGstin);
      ruleApplied = "IGST_SEC_10_1_B_BILL_TO_SHIP_TO";
    } else {
      posState = normalizeIndianState(
        deliveryState || customerState || normalizedSupplier,
        recipientGstin
      );
      ruleApplied = "IGST_SEC_10_1_A_MOVEMENT_TERMINATION";
    }
  } else if (normalizedType === "PURCHASE") {
    posState = normalizeIndianState(deliveryState || normalizedSupplier);
    ruleApplied = "INWARD_SUPPLY_RECEIVING_LOCATION";
  } else {
    posState = normalizedSupplier;
    ruleApplied = "CGST_SEC_10_1_C_COUNTER_DELIVERY";
  }

  const isInterState =
    Boolean(normalizedSupplier && posState) && normalizedSupplier !== posState;

  return {
    transactionType: normalizedType,
    itemType: normalizedItemType,
    placeOfSupplyState: posState,
    isZeroRatedSupply: false,
    isDistinctPerson: false,
    supplyType: isInterState ? "INTER_STATE" : "INTRA_STATE",
    ruleApplied,
  };
}
