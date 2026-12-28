import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";

const CATEGORIES = [
  "car",
  "rental",
  "housing",
  "clothes",
  "cosmetics",
  "electronics",
  "household",
  "shoes",
  "perfumes",
  "furniture",
  "jewelry",
  "accessories",
  "bags",
  "sports",
  "toys",
  "books",
  "tools",
  "beauty",
  "health",
  "other",
] as const;

export const topUsersDeclaration = {
  name: "get_top_rated_users",
  description:
    "Get the highest-rated sellers on Rigel Market based on ratings received across their listings. Use this when users ask for best sellers, trusted sellers, top-rated sellers, or recommended sellers.",
  parameters: {
    type: "object",
    properties: {
      category: {
        type: "string",
        enum: [...CATEGORIES],
        description:
          "Filter sellers by their listing category (car, rental, housing, clothes, cosmetics, electronics, household, shoes, perfumes, furniture, jewelry, accessories, bags, sports, toys, books, tools, beauty, health, or other).",
      },
      minRating: {
        type: "number",
        description: "Minimum average rating threshold (1-5). Default is 4.",
      },
      limit: {
        type: "number",
        description: "1 to 5 results; defaults to 5.",
      },
    },
    required: [],
  },
};

interface TopUsersArgs {
  category?: string;
  minRating?: number;
  limit?: number;
}

export async function executeTopUsers(args: TopUsersArgs) {
  await connectDB();

  const minRating = Math.min(5, Math.max(1, Number(args.minRating ?? 4) || 4));
  const requestedLimit = Number.isFinite(args.limit) ? Math.floor(args.limit!) : 5;
  const limit = Math.min(5, Math.max(1, requestedLimit));

  const listingMatch: Record<string, unknown> = {
    status: "approved",
    ratingCount: { $gt: 0 },
    $or: [{ availability: "active" }, { availability: { $exists: false } }],
  };
  if (args.category) listingMatch.category = args.category;

  // Aggregate directly from precomputed Listing.averageRating & ratingCount
  // instead of joining/unwinding the ratings collection for every listing.
  const sellerStats = await Listing.aggregate([
    { $match: listingMatch },
    {
      $group: {
        _id: "$owner",
        weightedSum: { $sum: { $multiply: ["$averageRating", "$ratingCount"] } },
        totalRatings: { $sum: "$ratingCount" },
      },
    },
    {
      $addFields: {
        avgRating: { $divide: ["$weightedSum", "$totalRatings"] },
      },
    },
    { $match: { avgRating: { $gte: minRating }, totalRatings: { $gte: 2 } } },
    { $sort: { avgRating: -1, totalRatings: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: User.collection.name,
        localField: "_id",
        foreignField: "_id",
        pipeline: [
          { $match: { isBanned: { $ne: true } } },
          { $project: { name: 1, brandName: 1, isPremium: 1, "verification.status": 1 } },
        ],
        as: "user",
      },
    },
    { $match: { "user.0": { $exists: true } } },
    {
      $project: {
        _id: 1,
        avgRating: 1,
        totalRatings: 1,
        user: { $arrayElemAt: ["$user", 0] },
      },
    },
  ]);

  if (sellerStats.length === 0) {
    return {
      results: [],
      message: `No sellers found with rating ${minRating} or higher.`,
    };
  }

  const formatted = sellerStats.map((s) => {
    const user = s.user as
      | {
          name?: string;
          brandName?: string;
          isPremium?: boolean;
          verification?: { status?: string };
        }
      | undefined;
    return {
      userId: s._id.toString(),
      name: user?.brandName?.trim() || user?.name || "Unknown",
      isPremium: user?.isPremium ?? false,
      isVerified: user?.verification?.status === "approved",
      averageRating: Math.round(s.avgRating * 10) / 10,
      totalRatings: s.totalRatings,
    };
  });

  return { results: formatted, count: formatted.length };
}
