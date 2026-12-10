import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstTaxRatesPage() {
  return renderGstDashboardPage(
    "tax-rates",
    "Effective-Dated GST Tax Rates",
    "Configure CGST, SGST, IGST, Cess, and Reverse Charge slabs by effective dates.",
    "/dashboard/gst/tax-rates"
  );
}
