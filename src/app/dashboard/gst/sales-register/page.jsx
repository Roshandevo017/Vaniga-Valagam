import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstSalesRegisterPage() {
  return renderGstDashboardPage(
    "sales-register",
    "Sales GST Register",
    "Outward supply invoices with CGST, SGST, IGST, and Place of Supply snapshots.",
    "/dashboard/gst/sales-register"
  );
}
