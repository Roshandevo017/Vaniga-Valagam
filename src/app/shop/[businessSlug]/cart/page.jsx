import { redirect } from "next/navigation";

export default async function CartRedirectPage({ params }) {
  const { businessSlug } = await params;
  redirect("/shop/" + encodeURIComponent(businessSlug));
}
