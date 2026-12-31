# Route Design Blueprint (Complete Route Inventory)

## 1. Public Website (7 routes)
- `/` — Cinematic Emerald Spatial Commerce launch experience (12 sections: Floating Glass Nav, 55:45 Asymmetric Hero, Connected Workspace Narrative, Interactive Module Explorer, 12-Col Bento Showcase, Scroll-Driven Storytelling, Industry Verticals, Pricing, Trust & Security, FAQ Accordion, Deep Forest CTA, Oversized Forest Footer)
- `/contact` — Asymmetric split contact & inquiry workspace
- `/privacy-policy` — Editorial legal documentation
- `/terms` — Editorial legal documentation
- `/dataconnect-check` — Spatial diagnostics utility
- `/storefront-host` — Custom domain host resolver

## 2. Authentication (8 routes)
- `/login` — 46:54 Deep Forest showcase + Warm Porcelain form workspace
- `/register` — 3-step animated onboarding inside 46:54 split shell
- `/forgot-password` — Recovery request inside 46:54 split shell
- `/reset-password` — Password reset inside 46:54 split shell
- `/customer/login`, `/customer/register`, `/customer/forgot-password`, `/customer/account` — Storefront-native customer auth & account portal

## 3. Super Admin (9 routes)
- `/admin` — 12-col Platform Intelligence Center (8-col analytics + 4-col health, subscription distribution, recent activity)
- `/admin/businesses` & `/admin/businesses/[businessId]` — Directory + 480–640px slide-over drawer + full tenant profile
- `/admin/subscriptions`, `/admin/billing`, `/admin/support`, `/admin/users`, `/admin/roles`, `/admin/activity`

## 4. Business Administration (39 routes)
- `/dashboard`, `/dashboard/workspace` — 12-col Asymmetric Business Intelligence Canvas (8-col revenue + 4-col forest performance card, 5/4/3 middle row, 7/5 bottom row)
- `/dashboard/business` — Organization, GSTINs, storefront domain & settings
- `/dashboard/branch`, `/dashboard/branch/[branchId]` — Multi-location control center with grid/list switch
- `/dashboard/products`, `/dashboard/products/[productId]` — Visual Catalog Studio (4-col desktop grid, split gallery detail)
- `/dashboard/inventory` — Warehouse Operations Center + movement timeline
- `/dashboard/suppliers`, `/dashboard/suppliers/[supplierId]` — Supplier relationship directory & ledger
- `/dashboard/purchases`, `/dashboard/purchases/[purchaseId]` — Procurement command center & document-style editor
- `/dashboard/pos` — 65:35 Next-Gen Billing Terminal (zero heavy glass, zero input delay, instant barcode/cart)
- `/dashboard/customers`, `/dashboard/customers/[customerId]` — Customer Intelligence Directory & 360 profile
- `/dashboard/employees` — People Operations & RBAC Matrix
- `/dashboard/expenses`, `/dashboard/expenses/[expenseId]` — Expense Operations & breakdown
- `/dashboard/offers`, `/dashboard/offers/[offerId]` — Campaign & Loyalty Studio
- `/dashboard/gst` + 12 sub-routes — Statutory GST Intelligence Hub
- `/dashboard/reports`, `/dashboard/shop`, `/dashboard/subscription`, `/dashboard/support`, `/dashboard/support/[ticketId]`, `/dashboard/notifications`, `/dashboard/notifications/[notificationId]`

## 5. Live Customer Storefront (18 routes)
- `/shop/[businessSlug]` — Editorial retail storefront using business-configured branding
- `/shop/[businessSlug]/product/[productId]` — 55:45 split gallery + purchase workspace
- `/shop/[businessSlug]/cart`, `/checkout`, `/contact`, `/pages/[pageSlug]`
- `/shop/[businessSlug]/account/*` — Overview, addresses, orders, returns, notifications, login, register, forgot-password
