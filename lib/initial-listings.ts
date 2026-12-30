import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";

export interface InitialListing {
  _id: string;
  title: string;
  description?: string;
  price: number;
  pricePeriod?: string;
  discountedPrice?: number | null;
  category: string;
  subcategory?: string;
  isElectric?: boolean;
  isFeatured?: boolean;
  availability?: "active" | "sold" | "rented";
  isLiked?: boolean;
  location?: {
    city?: string;
    region?: string;
    subcity?: string;
  };
  images: unknown[];
  owner?: {
    name?: string;
    brandName?: string;
    profileImage?: string;
    isPremium?: boolean;
  };
  createdAt: string;
  views?: number;
  likesCount?: number;
}

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function getInitialListings({
  limit = 13,
  query = "",
}: {
  limit?: number;
  query?: string;
} = {}): Promise<{ listings: InitialListing[]; totalPages: number }> {
  try {
    await connectDB();

    const filter: Record<string, unknown> = {
      status: "approved",
      $and: [{ $or: [{ availability: "active" }, { availability: { $exists: false } }] }],
    };

    const trimmedQuery = query.trim().slice(0, 80);
    if (trimmedQuery) {
      const searchRegex = new RegExp(escapeRegex(trimmedQuery), "i");
      const matchingOwners = await User.find({ name: searchRegex })
        .select("_id")
        .limit(50)
        .lean();

      filter.$or = [
        { title: searchRegex },
        { description: searchRegex },
        { "location.city": searchRegex },
        { "location.region": searchRegex },
        { "location.subcity": searchRegex },
        { "location.landmark": searchRegex },
        { searchKeywords: searchRegex },
        { owner: { $in: matchingOwners.map((owner) => owner._id) } },
      ];
    }

    const [rawListings, total] = await Promise.all([
      Listing.find(filter as never)
        .sort({ isFeatured: -1, createdAt: -1 })
        .limit(limit)
        .select("title description price pricePeriod discountedPrice category subcategory isElectric isFeatured availability location images createdAt views owner")
        .populate("owner", "name brandName isPremium profileImage")
        .lean(),
      Listing.countDocuments(filter as never),
    ]);

    const listings: InitialListing[] = rawListings.map((item) => {
      const owner = item.owner as
        | { _id?: unknown; name?: string; brandName?: string; profileImage?: string; isPremium?: boolean }
        | undefined;
      const location = item.location as
        | { city?: string; region?: string; subcity?: string }
        | undefined;

      return {
        _id: String(item._id),
        title: String(item.title ?? ""),
        description: item.description ? String(item.description) : undefined,
        price: Number(item.price ?? 0),
        pricePeriod: item.pricePeriod ? String(item.pricePeriod) : undefined,
        discountedPrice:
          item.discountedPrice === null || item.discountedPrice === undefined
            ? null
            : Number(item.discountedPrice),
        category: String(item.category ?? ""),
        subcategory: item.subcategory ? String(item.subcategory) : undefined,
        isElectric: Boolean(item.isElectric),
        isFeatured: Boolean(item.isFeatured),
        availability: item.availability as InitialListing["availability"],
        location: location
          ? {
              city: location.city,
              region: location.region,
              subcity: location.subcity,
            }
          : undefined,
        images: (Array.isArray(item.images) ? item.images : [])
          .map((img: unknown) => {
            if (typeof img === "string") return img;
            const image = (img ?? {}) as { url?: string; publicId?: string };
            return {
              url: String(image.url ?? ""),
              ...(image.publicId ? { publicId: String(image.publicId) } : {}),
            };
          })
          .filter((img: unknown): img is string | { url: string; publicId?: string } => {
            if (typeof img === "string") return img.length > 0;
            const image = img as { url?: string };
            return typeof image.url === "string" && image.url.length > 0;
          }),
        owner: owner
          ? {
              name: owner.name,
              brandName: owner.brandName,
              profileImage: owner.profileImage,
              isPremium: Boolean(owner.isPremium),
            }
          : undefined,
        createdAt: new Date(item.createdAt ?? Date.now()).toISOString(),
        views: Number(item.views ?? 0),
        likesCount: Number((item as { likesCount?: number }).likesCount ?? 0),
      };
    });

    return { listings, totalPages: Math.max(1, Math.ceil(total / limit)) };
  } catch (error) {
    console.error("Failed to load initial listings:", error);
    return { listings: [], totalPages: 1 };
  }
}
