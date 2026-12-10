import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstHsnSacPage() {
  return renderGstDashboardPage(
    "hsn-sac",
    "HSN / SAC Master",
    "Manage HSN/SAC codes, goods/services item types, and default GST classifications.",
    "/dashboard/gst/hsn-sac"
  );
}
