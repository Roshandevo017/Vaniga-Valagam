import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstEwayBillPage() {
  return renderGstDashboardPage(
    "eway-bill",
    "E-Way Bill Preparation",
    "Prepare E-Way Bill payloads for inter-state and movement-of-goods dispatches.",
    "/dashboard/gst/eway-bill"
  );
}
