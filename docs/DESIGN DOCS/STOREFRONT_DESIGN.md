# Live Customer Storefront Design

## Dynamic Brand Isolation
- Uses `resolveStorefrontCssVars(shop.design)` scoped exclusively to `.retail` / `.vv-store`
- Preserves business `primaryColor`, `secondaryColor`, `typography`, `productCard`, `components`, and `homepageSections`
- Defaults fallback to warm porcelain/neutral surfaces with refined Deep Forest / Emerald default preset (`#124C3C` / `#0C2922`) instead of legacy royal blue

## Storefront Experience
- Floating frosted-glass navigation with search popover, category explorer, wishlist badge, cart counter, and customer account drawer
- Editorial asymmetric hero banner + variable-proportion category showcase + refined product cards with subtle image zoom & quick-add feedback
- 55:45 Product Detail gallery + variant selector + live stock & quantity controls + related products
- Clean, opaque, high-contrast Cart & Checkout journey preserving GST calculations, coupon validation, shipping quotes, and mock/live payments
