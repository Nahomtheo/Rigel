import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";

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

export const searchListingsDeclaration = {
  name: "search_listings",
  description:
    "Search live Rigel Market listings by title, keywords, category, subcategory (e.g. guesthouse, villa, apartment, sedan, suv), city, region, or price range.",
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description:
          "Item title, type, or location keywords in English or Amharic (e.g. 'guest house', 'Toyota Corolla', 'Bole', 'Oromia').",
      },
      category: {
        type: "string",
        enum: [...CATEGORIES],
        description:
          "Optional category filter. Omit if unsure so matching titles/subcategories across categories are still found.",
      },
      subcategory: {
        type: "string",
        description:
          "Optional subcategory (e.g. 'guesthouse', 'apartment', 'house', 'villa', 'house_rental', 'apartment_rental', 'room_rental', 'sedan', 'suv', 'electric').",
      },
      city: { type: "string", description: "Optional Ethiopian city (e.g. Addis Ababa, Adama, Hawassa)." },
      region: { type: "string", description: "Optional Ethiopian region (e.g. Addis Ababa, Oromia, Amhara, Sidama)." },
      minPrice: { type: "number", description: "Minimum ETB price." },
      maxPrice: { type: "number", description: "Maximum ETB price." },
      isElectric: { type: "boolean", description: "Only electric vehicles." },
      sort: { type: "string", description: "newest, price-low, price-high, or oldest." },
      limit: { type: "number", description: "1 to 5 results; defaults to 5." },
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

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildTextConditions = (regex: RegExp) => [
  { title: regex },
  { description: regex },
  { searchKeywords: regex },
  { category: regex },
  { subcategory: regex },
  { "location.city": regex },
  { "location.region": regex },
  { "location.subcity": regex },
  { "location.landmark": regex },
];

const normalizeSubcategory = (raw?: string) => {
  if (!raw) return undefined;
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (cleaned === "guest_house") return "guesthouse";
  return cleaned;
};

export async function executeSearchListings(args: SearchArgs) {
  await connectDB();

  const buildFilter = (options: { includeCategory: boolean; includeSubcategory: boolean; wordSplit: boolean }) => {
    const andClauses: Record<string, unknown>[] = [
      { $or: [{ availability: "active" }, { availability: { $exists: false } }] },
    ];

    const filter: Record<string, unknown> = {
      status: "approved",
      $and: andClauses,
    };

    if (options.includeCategory && args.category) {
      filter.category = args.category;
    }
    if (options.includeSubcategory && args.subcategory) {
      const normalized = normalizeSubcategory(args.subcategory);
      if (normalized) filter.subcategory = normalized;
    }
    if (args.city) {
      filter["location.city"] = { $regex: escapeRegex(args.city.slice(0, 80)), $options: "i" };
    }
    if (args.region) {
      filter["location.region"] = { $regex: escapeRegex(args.region.slice(0, 80)), $options: "i" };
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
      const trimmed = args.query.trim().slice(0, 100);
      if (trimmed) {
        if (!options.wordSplit) {
          // Match flexible spacing/hyphens so "guest house" matches "guesthouse" too
          const flexPattern = trimmed
            .split(/\s+/)
            .map(escapeRegex)
            .join("[\\s_-]*");
          andClauses.push({ $or: buildTextConditions(new RegExp(flexPattern, "i")) });
        } else {
          const words = trimmed.split(/\s+/).filter((w) => w.length >= 2).slice(0, 5);
          for (const word of words) {
            andClauses.push({ $or: buildTextConditions(new RegExp(escapeRegex(word), "i")) });
          }
        }
      }
    }

    return filter;
  };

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

  const runQuery = (filter: Record<string, unknown>) =>
    Listing.find(filter)
      .select("title category subcategory price discountedPrice location.city location.region location.subcity isElectric owner averageRating")
      .sort(sortOption)
      .limit(limit)
      .populate("owner", "name brandName")
      .lean();

  let listings = await runQuery(
    buildFilter({ includeCategory: true, includeSubcategory: true, wordSplit: false })
  );

  // Fallback 1: if query has multiple words, match all words across fields
  if (listings.length === 0 && args.query && args.query.trim().includes(" ")) {
    listings = await runQuery(
      buildFilter({ includeCategory: true, includeSubcategory: true, wordSplit: true })
    );
  }

  // Fallback 2: if strict category/subcategory returned nothing while a query was given, relax category/subcategory
  if (listings.length === 0 && args.query && (args.category || args.subcategory)) {
    listings = await runQuery(
      buildFilter({ includeCategory: false, includeSubcategory: false, wordSplit: false })
    );
  }

  if (listings.length === 0) {
    return { results: [], message: "No listings found matching your criteria." };
  }

  const formatted = listings.map((l) => {
    const owner = l.owner as unknown as { name?: string; brandName?: string } | undefined;
    return {
      id: l._id?.toString(),
      title: l.title,
      category: l.category,
      subcategory: l.subcategory,
      price: l.discountedPrice && l.discountedPrice < l.price ? l.discountedPrice : l.price,
      originalPrice: l.discountedPrice && l.discountedPrice < l.price ? l.price : undefined,
      currency: "ETB",
      city: l.location?.city ?? "N/A",
      region: l.location?.region ?? "N/A",
      subcity: l.location?.subcity,
      isElectric: l.isElectric,
      seller: owner?.brandName?.trim() || owner?.name || "Unknown",
      rating: l.averageRating ?? 0,
    };
  });

  return { results: formatted, count: formatted.length };
}
