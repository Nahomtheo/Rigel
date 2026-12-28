import { MetadataRoute } from "next";
import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";
import { slugify } from "@/lib/slugify";

export const revalidate = 3600;

const SITE_URL = "https://rigelcars.com";

const STATIC_ROUTES: { path: string; changeFrequency: "daily" | "hourly" | "weekly" | "monthly"; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/search", changeFrequency: "hourly", priority: 0.9 },
  { path: "/llms.txt", changeFrequency: "weekly", priority: 0.5 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.3 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.3 },
  { path: "/delete-account", changeFrequency: "monthly", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    await connectDB();

    const [listings, users] = await Promise.all([
      Listing.find(
        {
          status: "approved",
          $or: [{ availability: "active" }, { availability: { $exists: false } }],
        },
        "_id title updatedAt images"
      )
        .sort({ updatedAt: -1 })
        .limit(5000)
        .lean(),
      User.find({ isBanned: { $ne: true }, role: "user" }, "_id updatedAt")
        .sort({ updatedAt: -1 })
        .limit(2000)
        .lean(),
    ]);

    return [
      ...staticEntries,
      ...listings.map((listing) => ({
        url: `${SITE_URL}/listing/${slugify(listing.title)}-${listing._id}`,
        lastModified: listing.updatedAt ?? new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.8,
        images:
          listing.images
            ?.map((image: { url?: string }) => image?.url)
            .filter((url: string | undefined): url is string => Boolean(url))
            .slice(0, 3) ?? [],
      })),
      ...users.map((user) => ({
        url: `${SITE_URL}/user/${user._id}`,
        lastModified: user.updatedAt ?? new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.5,
      })),
    ];
  } catch (error) {
    console.error("Sitemap generation failed:", error);
    return staticEntries;
  }
}
