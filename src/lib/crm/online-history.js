import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { resolveEffectiveBranchScope } from "@/lib/auth/session";

export async function getCustomerPurchaseHistory(session, customerId) {
  const scope = resolveEffectiveBranchScope(session);
  if (!scope.ok) return [];
  const data = await executeAdminGraphql(`query CustomerPurchases($businessId: UUID!, $customerId: UUID!) {
    saleOrders(where: { businessId: { eq: $businessId }, customerId: { eq: $customerId } }) {
      id branchId invoiceNumber transactionType totalAmount refundedAmount paymentStatus fulfillmentStatus status soldAt
    }
  }`, { businessId: session.business.id, customerId });
  return (data.saleOrders || [])
    .filter(order => !scope.restrictToAuthorized || scope.authorizedBranchIds.includes(order.branchId))
    .sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)))
    .map(order => ({ ...order, summary: `${order.invoiceNumber} · ${order.transactionType === "ONLINE_SHOP" ? "Online" : "In store"} · ${order.totalAmount} · ${order.fulfillmentStatus || order.status} · ${order.paymentStatus}` }));
}
