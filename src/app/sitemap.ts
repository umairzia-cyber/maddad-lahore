import { MetadataRoute } from "next";
import { appUrl } from "@/lib/config";
import { browsePublicJobs } from "@/lib/jobs";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (appUrl && !appUrl.includes("localhost") ? appUrl : "https://maddadgaar-three.vercel.app").replace(/\/+$/, "");
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: "hourly", priority: 1.0 },
    { url: `${baseUrl}/jobs/new`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/payments`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/safety`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/help`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  try {
    const publicJobs = await browsePublicJobs().catch(() => []);
    const jobRoutes: MetadataRoute.Sitemap = publicJobs.slice(0, 50).map((j) => ({
      url: `${baseUrl}/jobs/${j.id}`,
      lastModified: new Date(j.created_at),
      changeFrequency: "daily",
      priority: 0.7,
    }));

    return [...staticRoutes, ...jobRoutes];
  } catch {
    return staticRoutes;
  }
}
