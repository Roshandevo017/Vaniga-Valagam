export function formatIndianCurrency(value, currency = "INR") {
  const amount = Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "INR" ? `₹${amount}` : `${currency} ${amount}`;
}

export function formatPosInvoiceDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function amountToIndianWords(amount) {
  const num = Math.max(0, Number(amount || 0));
  const totalPaise = Math.round((num + Number.EPSILON) * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (n) => (n === 0 ? "" : n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`);
  const three = (n) => {
    const hundreds = Math.floor(n / 100);
    const remainder = n % 100;
    return `${hundreds ? `${ones[hundreds]} Hundred${remainder ? " " : ""}` : ""}${two(remainder)}`;
  };
  const convert = (n) => {
    if (n === 0) return "Zero";
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const remainder = n % 1000;
    return [
      crore ? `${two(crore)} Crore` : "",
      lakh ? `${two(lakh)} Lakh` : "",
      thousand ? `${two(thousand)} Thousand` : "",
      remainder ? three(remainder) : "",
    ].filter(Boolean).join(" ");
  };
  return `${convert(rupees)} Rupees${paise > 0 ? ` and ${two(paise)} Paise` : ""} Only`;
}

function joinAddress(parts) {
  return parts.map((part) => String(part || "").trim()).filter(Boolean).join(", ");
}

export function getPosInvoiceData(detail, business = {}) {
  const businessProfile = business || {};
  const sale = detail.sale;
  const snapshot = sale.invoiceSnapshot || {};
  const seller = snapshot.seller || {};
  const buyer = snapshot.buyer || {};
  const customer = sale.customer || {};
  const branch = sale.branch || {};
  const currency = seller.currency || businessProfile.currency || "INR";
  const billingAddress = joinAddress([
    buyer.addressLine1 || customer.addressLine1,
    buyer.city || customer.city,
    buyer.state || customer.state,
    buyer.postalCode || customer.postalCode,
  ]);
  const deliveryAddress = joinAddress([
    snapshot.deliveryAddress,
    snapshot.deliveryState,
  ]);
  const sellerAddress = joinAddress([
    seller.addressLine1 || businessProfile.addressLine1,
    seller.city || businessProfile.city,
    seller.state || businessProfile.state,
    seller.postalCode || businessProfile.postalCode,
  ]);
  const branchAddress = joinAddress([
    snapshot.branchAddressLine1 || branch.addressLine1,
    snapshot.branchCity || branch.city,
    snapshot.branchState || branch.state,
    snapshot.branchPostalCode || branch.postalCode,
  ]);
  const payments = detail.payments || [];
  const paymentMethods = [...new Set(
    payments.map((payment) => payment.paymentMethod || payment.method).filter(Boolean)
  )];

  return {
    sale,
    snapshot,
    items: detail.items || [],
    payments,
    currency,
    seller: {
      name: seller.name || businessProfile.name || branch.name || "Vaniga Valagam Store",
      email: seller.email || businessProfile.email || "",
      phone: seller.phone || businessProfile.phone || snapshot.branchPhone || branch.phone || "",
      address: sellerAddress,
      branchName: snapshot.branchName || branch.name || "Main Branch",
      branchCode: snapshot.branchCode || branch.code || "",
      branchAddress,
      logoUrl: seller.logoUrl || businessProfile.logoUrl || "",
      gstin: sale.supplierGstin || snapshot.supplierGstin || seller.taxIdentifier || businessProfile.taxIdentifier || "Unregistered",
    },
    buyer: {
      name: snapshot.billToName || buyer.name || customer.fullName || sale.customerName || "Walk-in Customer",
      phone: buyer.phone || customer.phone || "",
      email: buyer.email || customer.email || "",
      address: billingAddress,
      state: snapshot.billToState || buyer.state || customer.state || "",
      gstin: snapshot.customerGstin || sale.customerGstin || "",
    },
    shipping: {
      address: deliveryAddress || billingAddress || "Same as billing address",
      state: snapshot.deliveryState || buyer.state || customer.state || "",
    },
    placeOfSupply: sale.placeOfSupplyState || snapshot.placeOfSupplyState || branch.state || "-",
    supplyType: sale.supplyType || snapshot.supplyType || "INTRA_STATE",
    transactionType: sale.transactionType || snapshot.transactionType || "POS_COUNTER",
    paymentMethods,
    paymentMethod: paymentMethods.join(", ") || sale.paymentMethod || "CASH",
    paymentReferences: [...new Set(payments.map((payment) => payment.referenceNumber).filter(Boolean))],
    totalAmount: Number(sale.totalAmount || 0),
    paidAmount: Number(sale.paidAmount || 0),
    balanceDue: Math.max(0, Number((Number(sale.totalAmount || 0) - Number(sale.paidAmount || 0)).toFixed(2))),
    roundingAdjustment: Number(sale.roundingAdjustment ?? snapshot.roundingAdjustment ?? 0),
  };
}
