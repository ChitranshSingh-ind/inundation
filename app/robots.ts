import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  process.env.AUTH_URL?.trim() ||
  "https://inundation.deployxa.online";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/signin", "/signup", "/privacy", "/terms"],
      disallow: [
        "/admin",
        "/api",
        "/scan",
        "/tests",
        "/grade",
        "/schedule",
        "/predict",
        "/progress",
        "/settings",
      ],
    },
    sitemap: `${SITE_URL.replace(/\/$/, "")}/sitemap.xml`,
  };
}
