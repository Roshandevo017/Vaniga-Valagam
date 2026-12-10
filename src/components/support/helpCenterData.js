export const HELP_CENTER_CATEGORIES = [
  "ALL",
  "GETTING_STARTED",
  "POS_BILLING",
  "GST_COMPLIANCE",
  "INVENTORY_PURCHASES",
  "TEAM_ACCESS",
  "TROUBLESHOOTING",
];

export const HELP_CENTER_ARTICLES = [
  {
    id: "gs-branch-gst-setup",
    type: "GUIDE",
    category: "GETTING_STARTED",
    title: "Getting Started: Business Profile, Branches & GST Registrations",
    summary:
      "Configure your legal business details, add state-wise GSTIN registrations, and map each branch to its supplying GSTIN.",
    steps: [
      "Open Administration -> Business Management to verify your legal name, address, and default GST registration type.",
      "Add one or more GST registrations (GSTIN, legal name, state, and registration type). Same-state branches can share a GSTIN; different-state branches require separate registrations.",
      "Open Administration -> Branch Management, create or edit each branch, and link the matching active GST registration.",
      "Assign employees to branches under Employee Management so branch-scoped roles only view and bill within authorized branches.",
    ],
  },
  {
    id: "pos-place-of-supply",
    type: "MODULE_DOC",
    category: "POS_BILLING",
    title: "POS Billing & Automatic Place of Supply (CGST/SGST vs IGST)",
    summary:
      "How POS determines intra-state vs inter-state GST automatically from Supply Type, Delivery State, and Bill-To State.",
    steps: [
      "Select Over the Counter (In-Store Pickup) when the customer purchases and picks up goods at the store counter — Place of Supply defaults to the supplying branch state.",
      "Select Delivery / Dispatch (Bill-To / Ship-To) when shipping goods: set Ship-To / Delivery State, and optionally set Bill-To State for 3rd-party billing.",
      "Select Export / SEZ (Zero-Rated) for zero-rated LUT/Bond or IGST-paid supplies.",
      "All item prices, discounts, loyalty redemptions, and GST splits are recalculated and verified server-side when completing the sale.",
    ],
  },
  {
    id: "gst-compliance-hub",
    type: "MODULE_DOC",
    category: "GST_COMPLIANCE",
    title: "GST & Compliance Hub: HSN/SAC, ITC Ledger, Returns & Reports",
    summary:
      "Manage HSN/SAC tax classifications, track eligible vs blocked Input Tax Credit (ITC), and review GSTR-1 / GSTR-3B summaries.",
    steps: [
      "Maintain HSN/SAC codes and effective-dated tax rates under GST & Compliance -> HSN/SAC and Tax Rates.",
      "Review purchase-side Input Tax Credit under ITC Ledger and reconcile supplier invoices against GSTR-2B status.",
      "Use Sales Register, Purchase Register, and GST Reports with branch, GSTIN, and date-range filters to inspect output tax liability and net 3B payable.",
    ],
  },
  {
    id: "inv-purchases-stock",
    type: "MODULE_DOC",
    category: "INVENTORY_PURCHASES",
    title: "Inventory, Suppliers & Purchase Orders",
    summary:
      "Track branch-level stock on hand, record supplier purchase orders, and receive stock with automatic inventory updates.",
    steps: [
      "Add suppliers with their state and GSTIN (tax identifier) under Supplier Management.",
      "Create Purchase Orders under Purchase Management for a specific branch and supplier.",
      "Approve and receive stock to increment branch inventory and generate purchase ITC tracking entries where applicable.",
    ],
  },
  {
    id: "faq-employee-permissions",
    type: "FAQ",
    category: "TEAM_ACCESS",
    title: "Why can't an employee see Support, GST, or Business Settings?",
    summary:
      "Access to dashboard modules is controlled by role permissions and module permission matrices.",
    steps: [
      "Business Owners, Business Admins, and Branch Managers have Support access enabled by default.",
      "Cashiers, Sales Staff, and general Employees only see modules permitted by their assigned role and module permission settings.",
      "If a team member needs access to Support or another module, review their role assignment in Employee Management or contact your Super Admin for role matrix updates.",
    ],
  },
  {
    id: "ts-gst-reg-delete",
    type: "TROUBLESHOOTING",
    category: "TROUBLESHOOTING",
    title: "Troubleshooting: Unable to delete a GST registration",
    summary:
      "Why a GST registration cannot be deleted when linked to branches or historical tax records.",
    steps: [
      "Check Branch Management to see if any branch currently references that GST registration.",
      "Reassign affected branches to another active GST registration first, then retry deletion.",
      "If historical branch mappings or tax snapshots reference the GSTIN, mark the registration as Inactive instead of deleting it to preserve audit history.",
    ],
  },
  {
    id: "ts-pos-stock-error",
    type: "TROUBLESHOOTING",
    category: "TROUBLESHOOTING",
    title: "Troubleshooting: Insufficient stock or payment error during POS checkout",
    summary:
      "Resolve stock validation errors or duplicate submission blocks at checkout.",
    steps: [
      "Verify you selected the correct supplying branch in the sidebar branch switcher.",
      "Check available quantity (on-hand minus reserved) for the product under Inventory Management.",
      "If a sale was already submitted, inspect the Sales & Invoices tab in POS before retrying.",
    ],
  },
];
