import { redirect } from "next/navigation";

export default async function CheckoutRedirectPage({ params }) {
  const { businessSlug } = await params;
  redirect("/shop/" + encodeURIComponent(businessSlug));
}
