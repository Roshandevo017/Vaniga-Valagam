import { renderGstDashboardPage } from "./_pageHelper";

export default async function GstOverviewPage() {
  return renderGstDashboardPage(
    "overview",
    "Indian GST Compliance Hub",
    "Centralized output tax liability, ITC eligibility, GSTR preparation, and branch GSTIN mapping.",
    "/dashboard/gst"
  );
}
