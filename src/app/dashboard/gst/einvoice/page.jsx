import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstEinvoicePage() {
  return renderGstDashboardPage(
    "einvoice",
    "E-Invoice (IRP) Preparation",
    "Prepare IRN/QR payloads and track authorized GSP submission status.",
    "/dashboard/gst/einvoice"
  );
}
