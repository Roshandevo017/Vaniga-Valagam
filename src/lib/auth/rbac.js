export const USER_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  BUSINESS_OWNER: "BUSINESS_OWNER",
  BUSINESS_ADMIN: "BUSINESS_ADMIN",
  BRANCH_MANAGER: "BRANCH_MANAGER",
  CASHIER: "CASHIER",
  SALES_STAFF: "SALES_STAFF",
  EMPLOYEE: "EMPLOYEE",
};

export const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  BUSINESS_OWNER: "Business Owner",
  BUSINESS_ADMIN: "Business Admin",
  BRANCH_MANAGER: "Branch Manager",
  CASHIER: "Cashier",
  SALES_STAFF: "Sales Staff",
  EMPLOYEE: "Employee",
};

export const ROLE_PRIORITY = [
  "SUPER_ADMIN",
  "BUSINESS_OWNER",
  "BUSINESS_ADMIN",
  "BRANCH_MANAGER",
  "CASHIER",
  "SALES_STAFF",
  "EMPLOYEE",
];

export const ROLE_DEFAULT_PERMISSIONS = {
  SUPER_ADMIN: ["*", "platform:manage"],
  BUSINESS_OWNER: [
    "store:settings:manage", "store:products:publish", "store:categories:manage", "store:orders:manage", "store:reviews:manage", "store:offers:manage",
    "store:payments:manage",
    "store:refunds:approve",
    "business:read",
    "business:write",
    "branch:manage",
    "employee:read",
    "employee:manage",
    "pos:write",
    "pos:refund",
    "inventory:read",
    "inventory:write",
    "product:qr:read",
    "product:qr:manage",
    "product:qr:print",
    "crm:read",
    "crm:write",
    "expense:read",
    "expense:write",
    "expense:approve",
    "loyalty:manage",
    "subscription:read",
    "subscription:manage",
    "reports:read",
    "support:read",
    "support:write",
  ],
  BUSINESS_ADMIN: [
    "store:settings:manage", "store:products:publish", "store:categories:manage", "store:orders:manage", "store:reviews:manage", "store:offers:manage",
    "store:payments:manage",
    "store:refunds:approve",
    "business:read",
    "branch:manage",
    "employee:read",
    "employee:manage",
    "pos:write",
    "pos:refund",
    "inventory:read",
    "inventory:write",
    "product:qr:read",
    "product:qr:manage",
    "product:qr:print",
    "crm:read",
    "crm:write",
    "expense:read",
    "expense:write",
    "expense:approve",
    "loyalty:manage",
    "subscription:read",
    "reports:read",
    "support:read",
    "support:write",
  ],
  BRANCH_MANAGER: [
    "store:orders:manage",
    "branch:manage",
    "employee:read",
    "employee:manage",
    "pos:write",
    "pos:refund",
    "inventory:read",
    "inventory:write",
    "product:qr:read",
    "product:qr:manage",
    "product:qr:print",
    "crm:read",
    "crm:write",
    "expense:read",
    "expense:write",
    "reports:read",
    "support:read",
    "support:write",
  ],
  CASHIER: ["pos:write", "crm:read", "crm:write", "inventory:read", "product:qr:read", "product:qr:print"],
  SALES_STAFF: ["pos:write", "crm:read", "crm:write", "inventory:read", "product:qr:read", "product:qr:print"],
  EMPLOYEE: ["pos:write", "crm:read", "crm:write", "inventory:read", "product:qr:read", "product:qr:print"],
};

export const ROLE_DEFAULT_ROUTES = {
  SUPER_ADMIN: "/admin",
  BUSINESS_OWNER: "/dashboard",
  BUSINESS_ADMIN: "/dashboard",
  BRANCH_MANAGER: "/dashboard/branch",
  CASHIER: "/dashboard/workspace",
  SALES_STAFF: "/dashboard/workspace",
  EMPLOYEE: "/dashboard/workspace",
};

export const ROUTE_ACCESS_RULES = [
  {
    prefix: "/admin",
    allowedRoles: [USER_ROLES.SUPER_ADMIN],
    requiredPermission: "platform:manage",
  },
  {
    prefix: "/dashboard/business",
    allowedRoles: [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN],
    requiredPermission: "business:read",
  },
  {
    prefix: "/dashboard/branch",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "branch:manage",
  },
  {
    prefix: "/dashboard/employees",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "employee:read",
  },
  {
    prefix: "/dashboard/hr",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard/b2b",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard/customers",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: "crm:read",
  },
  {
    prefix: "/dashboard/khata",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: "crm:read",
  },
  {
    prefix: "/dashboard/pickup",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard/products",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: "inventory:read",
  },
  {
    prefix: "/dashboard/suppliers",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "inventory:write",
  },
  {
    prefix: "/dashboard/inventory",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: "inventory:read",
  },
  {
    prefix: "/dashboard/purchases",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "inventory:write",
  },
  {
    prefix: "/dashboard/pos",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: "pos:write",
  },
  {
    prefix: "/dashboard/shop",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard/expenses",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "expense:read",
  },
  {
    prefix: "/dashboard/reports",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "reports:read",
  },
  {
    prefix: "/dashboard/gst",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "reports:read",
  },
  {
    prefix: "/dashboard/accounting",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "reports:read",
  },
  {
    prefix: "/dashboard/ai-insights",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "reports:read",
  },
  {
    prefix: "/dashboard/ai-content",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard/offers",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    requiredPermission: "crm:read",
  },
  {
    prefix: "/dashboard/notifications",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard/subscription",
    allowedRoles: [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN],
    requiredPermission: "subscription:read",
  },
  {
    prefix: "/dashboard/support",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: "support:read",
  },
  {
    prefix: "/dashboard/workspace",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: null,
  },
  {
    prefix: "/dashboard",
    allowedRoles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    requiredPermission: null,
  },
];

export const NAVIGATION_ITEMS = [
  {
    label: "Platform Overview",
    href: "/admin",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Businesses",
    href: "/admin/businesses",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Verification & Approvals",
    href: "/admin/verifications",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Business Categories",
    href: "/admin/categories",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Branch Management",
    href: "/admin/branches",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Tenant Management",
    href: "/admin/tenants",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Business Onboarding",
    href: "/admin/onboarding",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Business Health Monitor",
    href: "/admin/health",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  // Stage B – Subscription & Finance
  { label: "Revenue Analytics", href: "/admin/revenue", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Payment Transactions", href: "/admin/transactions", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Payment Gateways", href: "/admin/gateways", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Merchant Payments", href: "/admin/merchant-payments", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Refund Management", href: "/admin/refunds", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Tax Management", href: "/admin/taxes", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Financial Reports", href: "/admin/financial-reports", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  // Stage C – Platform Monitoring
  { label: "System Health Monitor", href: "/admin/system-health", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Error & Exception Logs", href: "/admin/error-logs", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Security Monitoring", href: "/admin/security", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Login Sessions", href: "/admin/sessions", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Audit Logs", href: "/admin/audit-logs", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Backup & Recovery", href: "/admin/backups", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "API Monitoring", href: "/admin/api-monitoring", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  // Stage D – SaaS Configuration
  { label: "Subscription Plan Builder", href: "/admin/plans", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Feature Management", href: "/admin/features", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Usage & Limits", href: "/admin/usage-limits", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Global Platform Settings", href: "/admin/settings", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Notification Templates", href: "/admin/notification-templates", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "WhatsApp Messaging", href: "/admin/messaging", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Khata Usage Monitor", href: "/admin/khata", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Store Pickup Monitor", href: "/admin/pickup", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Loyalty & Rewards Monitor", href: "/admin/loyalty", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Accounting Monitor", href: "/admin/accounting", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "AI Assistant Monitor", href: "/admin/ai-intelligence", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "HR Suite Monitor", href: "/admin/hr", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "B2B Wholesale Monitor", href: "/admin/b2b", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Partners & Resellers", href: "/admin/partners", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Localization Management", href: "/admin/localization", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  // Stage E – Support & Communication
  { label: "Customer Management", href: "/admin/customers", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Feedback & Reviews", href: "/admin/reviews", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Ticket Management", href: "/admin/tickets", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Knowledge Base", href: "/admin/knowledge-base", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Marketing & Promotions", href: "/admin/promotions", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  // Stage F – Analytics & Intelligence
  { label: "Business Analytics", href: "/admin/business-analytics", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Platform Usage Analytics", href: "/admin/usage-analytics", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Churn Analytics", href: "/admin/churn-analytics", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Renewal Forecast", href: "/admin/renewal-forecast", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Geographic Analytics", href: "/admin/geographic-analytics", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  { label: "Platform Activity Insights", href: "/admin/activity-insights", roles: [USER_ROLES.SUPER_ADMIN], permission: "platform:manage" },
  {
    label: "Subscriptions",
    href: "/admin/subscriptions",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Billing & Invoices",
    href: "/admin/billing",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Support & Announcements",
    href: "/admin/support",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Users",
    href: "/admin/users",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "System Activity",
    href: "/admin/activity",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Roles & Permissions",
    href: "/admin/roles",
    roles: [USER_ROLES.SUPER_ADMIN],
    permission: "platform:manage",
  },
  {
    label: "Business Dashboard",
    href: "/dashboard",
    roles: [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN],
    permission: "business:read",
  },
  {
    label: "Business Management",
    href: "/dashboard/business",
    roles: [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN],
    permission: "business:read",
  },
  {
    label: "Branch Management",
    href: "/dashboard/branch",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "branch:manage",
  },
  {
    label: "Employee Management",
    href: "/dashboard/employees",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "employee:read",
  },
  {
    label: "HR, Attendance & Payroll",
    href: "/dashboard/hr",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: null,
  },
  {
    label: "B2B Wholesale",
    href: "/dashboard/b2b",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: null,
  },
  {
    label: "Customer CRM",
    href: "/dashboard/customers",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: "crm:read",
  },
  {
    label: "Digital Khata",
    href: "/dashboard/khata",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: "crm:read",
  },
  {
    label: "Store Pickup",
    href: "/dashboard/pickup",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: null,
  },
  {
    label: "Product Management",
    href: "/dashboard/products",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: "inventory:read",
  },
  {
    label: "Supplier Management",
    href: "/dashboard/suppliers",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "inventory:write",
  },
  {
    label: "Inventory Management",
    href: "/dashboard/inventory",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: "inventory:read",
  },
  {
    label: "Purchase Management",
    href: "/dashboard/purchases",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "inventory:write",
  },
  {
    label: "POS & Sales",
    href: "/dashboard/pos",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: "pos:write",
  },
  {
    label: "Online Shop",
    href: "/dashboard/shop",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: null,
  },
  {
    label: "Expense Management",
    href: "/dashboard/expenses",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "expense:read",
  },
  {
    label: "Reports & Analytics",
    href: "/dashboard/reports",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "reports:read",
  },
  {
    label: "GST & Compliance",
    href: "/dashboard/gst",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "reports:read",
  },
  {
    label: "Accounting & ERP",
    href: "/dashboard/accounting",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "reports:read",
  },
  {
    label: "AI Intelligence",
    href: "/dashboard/ai-insights",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "reports:read",
  },
  {
    label: "AI Content Studio",
    href: "/dashboard/ai-content",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: null,
  },
  {
    label: "Offers & Loyalty",
    href: "/dashboard/offers",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
    ],
    permission: "crm:read",
  },
  {
    label: "Notifications",
    href: "/dashboard/notifications",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: null,
  },
  {
    label: "Subscription",
    href: "/dashboard/subscription",
    roles: [USER_ROLES.BUSINESS_OWNER, USER_ROLES.BUSINESS_ADMIN],
    permission: "subscription:read",
  },
  {
    label: "Support",
    href: "/dashboard/support",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: "support:read",
  },
  {
    label: "Staff Workspace",
    href: "/dashboard/workspace",
    roles: [
      USER_ROLES.BUSINESS_OWNER,
      USER_ROLES.BUSINESS_ADMIN,
      USER_ROLES.BRANCH_MANAGER,
      USER_ROLES.CASHIER,
      USER_ROLES.SALES_STAFF,
      USER_ROLES.EMPLOYEE,
    ],
    permission: null,
  },
];

export const APP_MODULES = [
  ...[
    ["STORE_SETTINGS", "Store configuration & settings", "store:settings:manage"],
    ["STORE_PRODUCTS", "Store product publishing", "store:products:publish"],
    ["STORE_CATEGORIES", "Store categories", "store:categories:manage"],
    ["STORE_ORDERS", "Online order management", "store:orders:manage"],
    ["STORE_PAYMENTS", "Store payment management", "store:payments:manage"],
    ["STORE_REFUNDS", "Store refund approval", "store:refunds:approve"],
    ["STORE_REVIEWS", "Store review moderation", "store:reviews:manage"],
    ["STORE_OFFERS", "Store coupons & offers", "store:offers:manage"],
  ].map(([code, label, permission]) => ({ code, label, prefix: `/dashboard/shop/${code.toLowerCase()}`, viewPerms: [permission], createPerms: [], editPerms: [permission], deletePerms: [] })),
  { code: "DASHBOARD", label: "Dashboard", prefix: "/dashboard", viewPerms: [], createPerms: [], editPerms: [], deletePerms: [] },
  { code: "BUSINESS", label: "Business", prefix: "/dashboard/business", viewPerms: ["business:read"], createPerms: ["business:write"], editPerms: ["business:write"], deletePerms: [] },
  { code: "BRANCH", label: "Branch", prefix: "/dashboard/branch", viewPerms: ["branch:manage"], createPerms: ["branch:manage"], editPerms: ["branch:manage"], deletePerms: ["branch:manage"] },
  { code: "EMPLOYEE", label: "Employee", prefix: "/dashboard/employees", viewPerms: ["employee:read"], createPerms: ["employee:manage"], editPerms: ["employee:manage"], deletePerms: ["employee:manage"] },
  { code: "CUSTOMER", label: "Customer", prefix: "/dashboard/customers", viewPerms: ["crm:read"], createPerms: ["crm:write"], editPerms: ["crm:write"], deletePerms: ["crm:write"] },
  { code: "PRODUCT", label: "Product", prefix: "/dashboard/products", viewPerms: ["inventory:read"], createPerms: ["inventory:write"], editPerms: ["inventory:write"], deletePerms: ["inventory:write"] },
  { code: "INVENTORY", label: "Inventory", prefix: "/dashboard/inventory", viewPerms: ["inventory:read"], createPerms: ["inventory:write"], editPerms: ["inventory:write"], deletePerms: ["inventory:write"] },
  { code: "PURCHASE", label: "Purchase", prefix: "/dashboard/purchases", viewPerms: ["inventory:write"], createPerms: ["inventory:write"], editPerms: ["inventory:write"], deletePerms: ["inventory:write"] },
  { code: "POS", label: "POS", prefix: "/dashboard/pos", viewPerms: ["pos:write"], createPerms: ["pos:write"], editPerms: ["pos:refund"], deletePerms: ["pos:refund"] },
  { code: "EXPENSE", label: "Expense", prefix: "/dashboard/expenses", viewPerms: ["expense:read"], createPerms: ["expense:write"], editPerms: ["expense:approve"], deletePerms: ["expense:approve"] },
  { code: "REPORTS", label: "Reports", prefix: "/dashboard/reports", viewPerms: ["reports:read"], createPerms: [], editPerms: [], deletePerms: [] },
  { code: "GST", label: "GST & Compliance", prefix: "/dashboard/gst", viewPerms: ["reports:read"], createPerms: ["business:write"], editPerms: ["business:write"], deletePerms: [] },
  { code: "OFFERS", label: "Offers", prefix: "/dashboard/offers", viewPerms: ["crm:read"], createPerms: ["loyalty:manage"], editPerms: ["loyalty:manage"], deletePerms: ["loyalty:manage"] },
  { code: "SUBSCRIPTION", label: "Subscription", prefix: "/dashboard/subscription", viewPerms: ["subscription:read"], createPerms: ["subscription:manage"], editPerms: ["subscription:manage"], deletePerms: ["subscription:manage"] },
  { code: "SUPPORT", label: "Support", prefix: "/dashboard/support", viewPerms: ["support:read"], createPerms: ["support:write"], editPerms: ["support:write"], deletePerms: [] },
  { code: "SUPER_ADMIN", label: "Super Admin", prefix: "/admin", viewPerms: ["platform:manage"], createPerms: ["platform:manage"], editPerms: ["platform:manage"], deletePerms: ["platform:manage"] },
];

export function resolveModuleCodeForPath(pathname) {
  if (!pathname) return null;
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/workspace")) {
    return "DASHBOARD";
  }
  const sorted = [...APP_MODULES].sort((a, b) => b.prefix.length - a.prefix.length);
  const found = sorted.find(
    (m) => m.prefix !== "/dashboard" && pathname.startsWith(m.prefix)
  );
  return found ? found.code : null;
}

export function applyModuleMatrixToPermissions(basePermissions = [], matrixRows = []) {
  if (!Array.isArray(matrixRows) || matrixRows.length === 0) {
    return { permissions: basePermissions, modulePermissions: null };
  }
  const permSet = new Set(basePermissions);
  const modulePermissions = {};
  const moduleMap = new Map(APP_MODULES.map((m) => [m.code, m]));

  for (const row of matrixRows) {
    const mod = moduleMap.get(row.moduleCode);
    const flags = {
      isVisible: Boolean(row.isVisible),
      canView: Boolean(row.canView),
      canCreate: Boolean(row.canCreate),
      canEdit: Boolean(row.canEdit),
      canDelete: Boolean(row.canDelete),
    };
    modulePermissions[row.moduleCode] = flags;
    if (mod && row.moduleCode.startsWith("STORE_") && (!flags.isVisible || !flags.canView || !flags.canEdit)) {
      for (const p of [...mod.viewPerms, ...mod.editPerms]) permSet.delete(p);
      continue;
    }
    if (!mod) continue;

    if (!flags.isVisible || !flags.canView) {
      for (const p of mod.viewPerms) permSet.delete(p);
      permSet.delete(`module:${mod.code}:view`);
    } else {
      for (const p of mod.viewPerms) permSet.add(p);
      permSet.add(`module:${mod.code}:view`);
    }

    if (flags.canCreate) {
      for (const p of mod.createPerms) permSet.add(p);
      permSet.add(`module:${mod.code}:create`);
    } else {
      permSet.delete(`module:${mod.code}:create`);
    }

    if (flags.canEdit) {
      for (const p of mod.editPerms) permSet.add(p);
      permSet.add(`module:${mod.code}:edit`);
    } else {
      permSet.delete(`module:${mod.code}:edit`);
    }

    if (flags.canDelete) {
      for (const p of mod.deletePerms) permSet.add(p);
      permSet.add(`module:${mod.code}:delete`);
    } else {
      permSet.delete(`module:${mod.code}:delete`);
    }
  }

  return { permissions: Array.from(permSet), modulePermissions };
}

export function getDefaultRouteForRole(role) {
  if (role === "CUSTOMER") return "/customer/account";
  return ROLE_DEFAULT_ROUTES[role] || "/dashboard/workspace";
}

export function hasPermission(userPermissions = [], requiredPermission) {
  if (!requiredPermission) return true;
  if (userPermissions.includes("*")) return true;
  return userPermissions.includes(requiredPermission);
}

export function canAccessPath(
  pathname,
  role,
  permissions = [],
  modulePermissions = null
) {
  if (role === "CUSTOMER") {
    return false;
  }
  const modCode = resolveModuleCodeForPath(pathname);
  if (modCode && modulePermissions && modulePermissions[modCode]) {
    const modRule = modulePermissions[modCode];
    if (!modRule.isVisible || !modRule.canView) {
      return false;
    }
  }

  const matched = ROUTE_ACCESS_RULES.find((rule) => pathname.startsWith(rule.prefix));
  if (!matched) return true;
  if (!matched.allowedRoles.includes(role)) return false;
  return hasPermission(permissions, matched.requiredPermission);
}

export function getNavigationForUser(
  role,
  permissions = [],
  modulePermissions = null
) {
  return NAVIGATION_ITEMS.filter((item) => {
    if (!item.roles.includes(role)) return false;
    if (!hasPermission(permissions, item.permission)) return false;
    const modCode = resolveModuleCodeForPath(item.href);
    if (modCode && modulePermissions && modulePermissions[modCode]) {
      const modRule = modulePermissions[modCode];
      if (!modRule.isVisible || !modRule.canView) return false;
    }
    return true;
  });
}
