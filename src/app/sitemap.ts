import { MetadataRoute } from "next";

// Build timestamp for stable lastmod
const buildTime = process.env.BUILD_TIME || new Date().toISOString();

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";

  return [
    {
      url: siteUrl,
      lastModified: buildTime,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: buildTime,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: buildTime,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: buildTime,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
