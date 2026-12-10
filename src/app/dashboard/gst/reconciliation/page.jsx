import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstReconciliationPage() {
  return renderGstDashboardPage(
    "reconciliation",
    "GSTR-2B Reconciliation",
    "Match purchase ITC entries against GSTR-2B supplier filings.",
    "/dashboard/gst/reconciliation"
  );
}
