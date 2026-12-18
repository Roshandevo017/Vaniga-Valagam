import StoreFrame from "@/components/shop/StoreFrame";
import Content from "./Content";

export default async function Page({params, searchParams}) {
  const {businessSlug} = await params;
  return <StoreFrame slug={businessSlug} searchParams={searchParams}><Content /></StoreFrame>;
}
