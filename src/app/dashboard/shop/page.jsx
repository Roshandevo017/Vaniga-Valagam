import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";
import { getShopPermissionsForSession } from "@/lib/shop/service";
import ShopManagementClient from "@/components/shop/ShopManagementClient";

export const metadata = {
  title: "Online Shop | Vaniga Valagam",
  description: "Manage your public online shop, product catalog, and online orders.",
};

export default async function ShopManagementPage() {
  const session = await getServerSession();
  if (!session?.authenticated) {
    redirect("/login");
  }

  const permissions = getShopPermissionsForSession(session);
  if (!permissions.canRead) {
    redirect("/dashboard");
  }

  return <ShopManagementClient permissions={permissions} />;
}
