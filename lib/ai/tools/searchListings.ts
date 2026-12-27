import { SchemaType } from "@google/generative-ai";
import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";

export const searchListingsDeclaration = {
  name: "search_listings",
      description: "Find live listings matching a user's request.",
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      query: {
        type: SchemaType.STRING,
        description: "Short item or location query in English or Amharic.",
      },
      category: {
        type: SchemaType.STRING,
        description: "car, rental, housing, or clothes.",
      },
      subcategory: {
        type: SchemaType.STRING,
        description: "Optional subcategory.",
      },
      city: {
        type: SchemaType.STRING,
        description: "Optional Ethiopian city.",
      },
      region: {
        type: SchemaType.STRING,
        description: "Optional Ethiopian region.",
      },
      minPrice: {
        type: SchemaType.NUMBER,
        description: "Minimum ETB price.",
      },
      maxPrice: {
        type: SchemaType.NUMBER,
        description: "Maximum ETB price.",
      },
      isElectric: {
        type: SchemaType.BOOLEAN,
        description: "Only electric vehicles.",
      },
      sort: {
        type: SchemaType.STRING,
        description: "newest, price-low, price-high, or oldest.",
      },
      limit: {
        type: SchemaType.NUMBER,
        description: "1 to 5 results; defaults to 5.",
      },
    },
    required: [],
  },
};

interface SearchArgs {
  query?: string;
  category?: string;
  subcategory?: string;
  city?: string;
  region?: string;
  minPrice?: number;
  maxPrice?: number;
  isElectric?: boolean;
  sort?: string;
  limit?: number;
}

export async function executeSearchListings(args: SearchArgs) {
  await connectDB();

  const filter: Record<string, unknown> = {
    status: "approved",
    $and: [{ $or: [{ availability: "active" }, { availability: { $exists: false } }] }],
  };

  if (args.category) {
    filter.category = args.category;
  }
  if (args.subcategory) {
    filter.subcategory = args.subcategory;
  }
  if (args.city) {
    filter["location.city"] = { $regex: args.city.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  }
  if (args.region) {
    filter["location.region"] = { $regex: args.region.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  }
  if (args.isElectric) {
    filter.isElectric = true;
  }
  if (args.minPrice != null || args.maxPrice != null) {
    const priceFilter: Record<string, number> = {};
    if (args.minPrice != null) priceFilter.$gte = args.minPrice;
    if (args.maxPrice != null) priceFilter.$lte = args.maxPrice;
    filter.price = priceFilter;
  }

  if (args.query) {
    const escaped = args.query.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i"); 
    
    filter.$or = [
      { title: regex },
      { description: regex },
      { searchKeywords: regex },
      { "location.city": regex },
      { "location.subcity": regex },
      { "location.landmark": regex },
    ];
  }

  let sortOption: Record<string, 1 | -1> = { isFeatured: -1, createdAt: -1 };
  switch (args.sort) {
    case "price-low":
      sortOption = { isFeatured: -1, price: 1 };
      break;
    case "price-high":
      sortOption = { isFeatured: -1, price: -1 };
      break;
    case "oldest":
      sortOption = { isFeatured: -1, createdAt: 1 };
      break;
  }

  const requestedLimit = Number.isFinite(args.limit) ? Math.floor(args.limit!) : 5;
  const limit = Math.min(5, Math.max(1, requestedLimit));

  const listings = await Listing.find(filter)
    .sort(sortOption)
    .limit(limit)
    .populate("owner", "name")
    .lean();

  if (listings.length === 0) {
    return { results: [], message: "No listings found matching your criteria." };
  }

  const formatted = listings.map((l) => ({
    id: l._id?.toString(),
    title: l.title,
    category: l.category,
    subcategory: l.subcategory,
    price: l.price,
    currency: "ETB",
    city: l.location?.city ?? "N/A",
    region: l.location?.region ?? "N/A",
    isElectric: l.isElectric,
    seller: (l.owner as unknown as { name?: string })?.name ?? "Unknown",
    rating: l.averageRating ?? 0,
  }));

  return { results: formatted, count: formatted.length };
}
