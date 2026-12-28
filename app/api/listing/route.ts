import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { slugify } from "@/lib/slugify";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(req: Request) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const query: Record<string, unknown> = {
      status: "approved",
      $or: [{ availability: "active" }, { availability: { $exists: false } }],
    };
    const category = searchParams.get("category");
    const minPriceValue = searchParams.get("minPrice");
    const location = searchParams.get("location")?.trim().slice(0, 80);
    if (category) query.category = { $in: category.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean).slice(0, 20) };
    if (location) query["location.city"] = { $regex: escapeRegex(location), $options: "i" };
    if (minPriceValue) {
      const minPrice = Number(minPriceValue);
      if (!Number.isFinite(minPrice) || minPrice < 0) return Response.json({ error: "Invalid minimum price" }, { status: 400 });
      query.price = { $gte: minPrice };
    }
    const excludedKeys = new Set(["category", "minPrice", "location", "featured"]);
    searchParams.forEach((value, key) => {
      if (!excludedKeys.has(key) && /^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(key)) query[`specs.${key}`] = value.slice(0, 80);
    });
    if (searchParams.get("featured") === "true") query.isFeatured = true;

    const listings = await Listing.find(query)
      .select("title description price pricePeriod discountedPrice category subcategory location images specs isFeatured availability createdAt owner")
      .sort({ createdAt: -1 })
      .limit(24)
      .populate("owner", "name brandName isPremium profileImage")
      .lean();
    return Response.json(listings);
  } catch {
    return Response.json({ error: "Failed to fetch listings" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return Response.json({ error: "Unauthorized" }, { status: 401 });
    await connectDB();

    const body = await req.json();
    const { title, description, category: rawCategory, location, pricing, images, specs } = body;
    const category = rawCategory === "house" ? "housing" : rawCategory;
    const price = Number(pricing);
    const user = await User.findOne({ email: session.user.email }).select("_id isVerified");
    if (!user) return Response.json({ error: "User not found" }, { status: 404 });
    if (!user.isVerified) return Response.json({ error: "You must be verified to post listings" }, { status: 403 });

    if (typeof title !== "string" || title.trim().length < 3 || title.length > 120 ||
        typeof description !== "string" || description.trim().length < 5 || description.length > 5000 ||
        !Number.isFinite(price) || price <= 0 || !["car", "housing", "clothes"].includes(category) ||
        typeof location !== "string" || !location.trim() || location.length > 160 ||
        !Array.isArray(images) || images.length < 1 || images.length > 8) {
      return Response.json({ error: "Invalid listing details" }, { status: 400 });
    }
    const safeImages = images.filter((image) => {
      if (typeof image?.url !== "string" || typeof image?.publicId !== "string" || image.publicId.length > 200) return false;
      try {
        const url = new URL(image.url);
        return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
      } catch { return false; }
    });
    if (safeImages.length !== images.length) return Response.json({ error: "Invalid listing images" }, { status: 400 });

    const [city = "", region = ""] = location.split(",").map((part: string) => part.trim());
    const listing = await Listing.create({
      title: title.trim(), description: description.trim(), category,
      slug: `${slugify(title)}-${Date.now()}`, price,
      location: { city, region, country: "Ethiopia" },
      images: safeImages, specs: specs && typeof specs === "object" ? specs : {},
      owner: user._id, status: "approved", isFeatured: false,
    });
    return Response.json(listing, { status: 201 });
  } catch {
    return Response.json({ error: "Failed to create listing" }, { status: 500 });
  }
}
