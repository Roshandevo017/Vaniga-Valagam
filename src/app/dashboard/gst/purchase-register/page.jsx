import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstPurchaseRegisterPage() {
  return renderGstDashboardPage(
    "purchase-register",
    "Purchase GST & ITC Register",
    "Inward supply invoices and supplier GSTIN verification.",
    "/dashboard/gst/purchase-register"
  );
}
