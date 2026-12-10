import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstRegistrationsPage() {
  return renderGstDashboardPage(
    "registrations",
    "GST Registrations & Branch Mapping",
    "Review multi-state GSTINs and branch tax registration assignments.",
    "/dashboard/gst/registrations"
  );
}
