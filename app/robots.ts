// app/robots.ts
import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/dashboard/", "/chat/", "/Inbox/", "/reset-password/", "/forgot-password/"],
    }],
    sitemap: "https://rigelcars.com/sitemap.xml",
  };
}
