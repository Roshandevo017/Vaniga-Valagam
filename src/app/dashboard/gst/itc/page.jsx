import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstItcPage() {
  return renderGstDashboardPage(
    "itc",
    "Input Tax Credit (ITC) Ledger",
    "Track eligible, ineligible, blocked (Sec 17(5)), and reversed purchase ITC.",
    "/dashboard/gst/itc"
  );
}
