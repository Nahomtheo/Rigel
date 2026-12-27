import { SchemaType } from "@google/generative-ai";
import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";

export const getListingDeclaration = {
  name: "get_listing",
      description: "Get details for one listing when the user gives its ID.",
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      listingId: {
        type: SchemaType.STRING,
        description: "Listing ID.",
      },
    },
    required: ["listingId"],
  },
};

export async function executeGetListing(args: { listingId: string }) {
  if (!/^[a-f\d]{24}$/i.test(args.listingId)) return { error: "Invalid listing ID." };
  await connectDB();

  const listing = await Listing.findOne({ _id: args.listingId, status: "approved" })
    .select("title description category subcategory price isElectric location specs images owner views averageRating ratingCount isFeatured createdAt availability")
    .populate("owner", "name brandName isPremium")
    .lean();

  if (!listing) {
    return { error: "Listing not found." };
  }

  const owner = listing.owner as unknown as {
    name?: string;
    brandName?: string;
    isPremium?: boolean;
  };

  return {
    id: listing._id?.toString(),
    title: listing.title,
    description: listing.description?.slice(0, 700),
    category: listing.category,
    subcategory: listing.subcategory,
    price: listing.price,
    currency: "ETB",
    isElectric: listing.isElectric,
    location: {
      city: listing.location?.city ?? "N/A",
      region: listing.location?.region ?? "N/A",
      subcity: listing.location?.subcity ?? null,
      woreda: listing.location?.woreda ?? null,
      landmark: listing.location?.landmark ?? null,
    },
    specs: Object.fromEntries(
      Object.entries(listing.specs instanceof Map ? Object.fromEntries(listing.specs) : listing.specs ?? {})
        .slice(0, 8)
        .map(([key, value]) => [key, String(value).slice(0, 100)])
    ),
    imageCount: listing.images?.length ?? 0,
    seller: {
      name: owner?.brandName?.trim() || owner?.name || "Unknown",
      isPremium: owner?.isPremium ?? false,
    },
    views: listing.views,
    rating: listing.averageRating ?? 0,
    ratingCount: listing.ratingCount ?? 0,
    featured: listing.isFeatured,
    createdAt: listing.createdAt,
  };
}
