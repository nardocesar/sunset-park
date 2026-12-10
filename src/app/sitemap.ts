import { MetadataRoute } from "next";

// Stable lastmod: BUILD_TIME > Railway commit SHA hash > fixed dates per page
function getLastModified(page: "home" | "terms" | "privacy" | "contact" | "solo" | "apoie"): string {
  // Explicit build time (set during deployment)
  if (process.env.BUILD_TIME) return process.env.BUILD_TIME;

  // Railway commit SHA: use a stable date derived from the commit
  const commitSha = process.env.RAILWAY_GIT_COMMIT_SHA;
  if (commitSha) {
    // Derive a stable date from the commit SHA (hex to timestamp)
    const hash = parseInt(commitSha.slice(0, 8), 16);
    const baseTime = new Date("2024-01-01T00:00:00Z").getTime();
    const stableTime = new Date(baseTime + (hash % (365 * 24 * 60 * 60 * 1000)));
    return stableTime.toISOString();
  }

  // Fallback: fixed dates per page
  const fixedDates: Record<string, string> = {
    home: "2024-12-01T00:00:00Z",
    solo: "2026-12-07T00:00:00Z",
    apoie: "2026-12-10T00:00:00Z",
    terms: "2024-11-15T00:00:00Z",
    privacy: "2024-11-15T00:00:00Z",
    contact: "2024-11-15T00:00:00Z",
  };
  return fixedDates[page];
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";

  return [
    {
      url: siteUrl,
      lastModified: getLastModified("home"),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/solo`,
      lastModified: getLastModified("solo"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/apoie`,
      lastModified: getLastModified("apoie"),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: getLastModified("terms"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: getLastModified("privacy"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: getLastModified("contact"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
