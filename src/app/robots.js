import { getPlatformBaseUrl } from "@/lib/shop/seo";

export default function robots() {
  const baseUrl = getPlatformBaseUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/shop/"],
        disallow: [
          "/api/",
          "/admin/",
          "/dashboard/",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/dataconnect-check",
          "/shop/*/cart",
          "/shop/*/checkout",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
