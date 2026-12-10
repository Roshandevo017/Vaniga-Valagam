import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstReportsPage() {
  return renderGstDashboardPage(
    "reports",
    "GST Reports & CSV Exports",
    "HSN/rate-wise, state-wise, and register reports filtered by branch, GSTIN, and period.",
    "/dashboard/gst/reports"
  );
}
