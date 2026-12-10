import { renderGstDashboardPage } from "../_pageHelper";

export default async function GstReturnsPage() {
  return renderGstDashboardPage(
    "returns",
    "GSTR-1 & GSTR-3B Preparation",
    "Prepare and validate outward and net-payable GST returns for authorized GSP filing.",
    "/dashboard/gst/returns"
  );
}
