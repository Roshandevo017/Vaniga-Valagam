# Storefront management integration

Extend the Business Owner Dashboard. Preserve existing working tree changes. Do not create a separate administrator application or duplicate shared entities.

## Module map

| Request | Existing integration | Required extension |
| --- | --- | --- |
| Customers | CRM CustomerManagementClient / CustomerDetailClient, authentication, SaleOrder | Online tab, identity linking, addresses, preferences, online activity |
| Orders | ShopManagementClient orders, SaleOrder, shop inventory service | Atomic transitions, assignment, notes, cancellation history and notifications |
| Returns | SaleReturn, SalePayment, SaleItem and existing refund flows | Eligibility, item quantities, approvals, atomic refund and inventory reconciliation |
| Reviews | Product and customer identities | Verify storage and implement immutable feedback plus moderation audit |
| Wishlist | Public storefront/customer records | Verify persistence; aggregate tenant-isolated popularity and measurable conversion |
| Domains | shop/domain.js, existing shop configuration | Domain ownership uniqueness, provider adapter, verification and truthful SSL status |
| Advanced settings | Existing shop settings, business currency, tax/billing | Validated operational settings enforced during checkout |
| Access | Existing RBAC and shop permissions | Separate sensitive permissions and service-side tenant/branch enforcement |
| Reports | ReportsAnalyticsClient, reports service, storefront dashboard aggregates | Online filters, shared exports and single-count sales attribution |

## Implementation status

The existing dashboard contains the nine integrations above. Runtime validation is pending. Payment updates and returns use transaction guards. Refunds use mock payments. Wishlist conversion measures first saves followed by a paid or delivered online purchase by the same customer for the same product. This metric does not establish causation.

## Cloud changes

The compatible PostgreSQL migration added customer identity and preference fields, product reviews, customer wishlists and store domains. Firebase deployed the main Data Connect schema for vaiga-valagam in us-east4. The application and connectors were not deployed. No application build or tests were run.

## Hosting requirements

Deploy the application before checking custom hostnames. Configure each custom hostname and its certificate with the hosting provider. Publish the TXT and CNAME records shown in Domains. Activation checks the ownership token, alias, HTTPS certificate and storefront health route. The app does not issue certificates. Custom root requests resolve to the active shop and internal links use the existing shop paths.

## Files updated in this pass

- dataconnect/dataconnect.yaml selects compatible schema migration.
- src/lib/shop/domain-provider.js and src/app/api/v1/public/storefront-health/route.js replace the pending verification stub.
- src/middleware.js and src/app/storefront-host/page.jsx route custom homepages.
- src/lib/shop/management.js and src/components/shop/StoreOperationsTab.jsx handle domain updates and wishlist purchase metrics.