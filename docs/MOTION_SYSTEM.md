# Motion System & Interaction Specifications

## Animation Engine
- **Primary**: `framer-motion` (v14.14.0) wrapped in `<MotionConfig reducedMotion="user">`
- **CSS**: GPU-composited `transform` and `opacity` keyframes with `prefers-reduced-motion: reduce` overrides

## Central Motion Tokens
| Token | Duration | Usage |
|---|---|---|
| `instant` | `80ms` | Immediate tactical feedback |
| `press` | `100ms` | Button press scale (`0.97`) |
| `icon` | `140ms` | Micro icon transitions |
| `hover` | `200ms` | Card & button hover states |
| `dropdown` | `200ms` | Popovers & menus |
| `tabs` | `240ms` | Shared-layout tab indicator |
| `modal` | `280ms` | Dialog scale `0.98 -> 1` |
| `drawer` | `320ms` | Slide-over & mobile sheet |
| `sidebar` | `280ms` | Navigation rail & group collapse |
| `page` | `300ms` | Route & view transitions |
| `gallery` | `350ms` | Storefront product crossfades |
| `chart` | `600ms` | Recharts data interpolation |
| `reveal` | `700ms` | Marketing scroll reveals |
| `hero` | `900ms` | Hero typography text-mask reveal |

## Easing Curves
- Standard: `cubic-bezier(0.2, 0, 0, 1)`
- Entrance: `cubic-bezier(0.16, 1, 0.3, 1)`
- Exit: `cubic-bezier(0.4, 0, 1, 1)`

## Motion Intensity Policy
- **High Expressive**: Public website (`/`, `/contact`), Storefront editorial hero
- **Medium Expressive**: Auth, Business Dashboard, CRM, Product Studio, Customer Account
- **Restrained Operational**: Inventory, Purchases, Sales, Orders, Employees, Reports
- **Minimal Critical**: POS Terminal, GST Registers, Subscriptions, Checkout Payment (never delay barcode input, keyboard flow, or payable totals)
