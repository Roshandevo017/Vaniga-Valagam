import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstPlaceOfSupplyPage() {
  return renderGstDashboardPage(
    "place-of-supply",
    "Place of Supply Rules",
    "Statutory CGST/IGST Section 10, 12, 16, and 25(4) determination rules.",
    "/dashboard/gst/place-of-supply"
  );
}
