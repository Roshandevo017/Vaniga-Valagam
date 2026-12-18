import { redirect } from "next/navigation";

export default async function CompareRedirectPage({ params }) {
  const { businessSlug } = await params;
  redirect("/shop/" + encodeURIComponent(businessSlug) + "#compare");
}
