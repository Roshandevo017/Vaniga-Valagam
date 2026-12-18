import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { resolveEffectiveBranchScope } from "@/lib/auth/session";
import { parseOrderDeliverySnapshot } from "./order-snapshot";

export { parseOrderDeliverySnapshot };

export async function getCustomerPurchaseHistory(session, customerId) {
  const scope = resolveEffectiveBranchScope(session);
  if (!scope.ok) return [];
  const data = await executeAdminGraphql(`query CustomerPurchases($businessId: UUID!, $customerId: UUID!) {
    saleOrders(where: { businessId: { eq: $businessId }, customerId: { eq: $customerId } }) {
      id branchId invoiceNumber transactionType totalAmount refundedAmount paymentStatus fulfillmentStatus status soldAt shippingAddressJson
      branch { id name code }
    }
  }`, { businessId: session.business.id, customerId });
  return (data.saleOrders || [])
    .filter(order => !scope.restrictToAuthorized || scope.authorizedBranchIds.includes(order.branchId))
    .sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)))
    .map(order => {
      const { deliveryAddress, giftInfo } = parseOrderDeliverySnapshot(order.shippingAddressJson);
      return {
        ...order,
        branchName: order.branch?.name || null,
        branchCode: order.branch?.code || null,
        deliveryAddress,
        giftInfo,
        summary: `${order.invoiceNumber} · ${order.transactionType === "ONLINE_SHOP" ? "Online" : "In store"} · ${order.totalAmount} · ${order.fulfillmentStatus || order.status} · ${order.paymentStatus}`,
      };
    });
}
