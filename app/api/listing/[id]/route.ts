import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";
import cloudinary from "@/lib/cloudinary";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { slugify } from "@/lib/slugify";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const listing = await Listing.findById(id).select("-__v").lean();
    if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });
    if (listing.status !== "approved") {
      const session = await getServerSession(authOptions);
      const user = session?.user?.email ? await User.findOne({ email: session.user.email }).select("_id") : null;
      const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin";
      if (!user || (!listing.owner.equals(user._id) && !isAdmin)) return Response.json({ error: "Listing not found" }, { status: 404 });
    }
    await Listing.updateOne({ _id: id }, { $inc: { views: 1 } });
    return Response.json(listing);
  } catch {
    return Response.json({ error: "Failed to fetch listing" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return Response.json({ error: "Unauthorized" }, { status: 401 });
    await connectDB();
    const { id } = await params;
    const [user, listing] = await Promise.all([
      User.findOne({ email: session.user.email }).select("_id"),
      Listing.findById(id),
    ]);
    if (!user) return Response.json({ error: "User not found" }, { status: 404 });
    if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });
    const isAdmin = (session.user as { role?: string }).role === "admin";
    if (!listing.owner.equals(user._id) && !isAdmin) return Response.json({ error: "Forbidden" }, { status: 403 });

    await Listing.deleteOne({ _id: listing._id });
    await Promise.allSettled((listing.images || []).map((image: { publicId?: string }) => image.publicId ? cloudinary.uploader.destroy(image.publicId) : Promise.resolve()));
    return Response.json({ message: "Listing deleted successfully" });
  } catch {
    return Response.json({ error: "Failed to delete listing" }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return Response.json({ error: "Unauthorized" }, { status: 401 });
    await connectDB();
    const { id } = await params;
    const body = await req.json();
    const { title, description, pricing, category: rawCategory, location, specs, images } = body;
    const category = rawCategory === "house" ? "housing" : rawCategory;
    const price = Number(pricing);
    const [user, listing] = await Promise.all([
      User.findOne({ email: session.user.email }).select("_id isVerified"),
      Listing.findById(id),
    ]);
    if (!user) return Response.json({ error: "User not found" }, { status: 404 });
    if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });
    const isAdmin = (session.user as { role?: string }).role === "admin";
    if (!listing.owner.equals(user._id) && !isAdmin) return Response.json({ error: "Forbidden" }, { status: 403 });
    if (!user.isVerified) return Response.json({ error: "You must be verified" }, { status: 403 });
    if (typeof title !== "string" || title.trim().length < 3 || title.length > 120 ||
        typeof description !== "string" || description.trim().length < 5 || description.length > 5000 ||
        !Number.isFinite(price) || price <= 0 || !["car", "housing", "clothes"].includes(category) ||
        typeof location !== "string" || location.length > 160 || !Array.isArray(images) || images.length > 8) {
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
    const updated = await Listing.findByIdAndUpdate(id, {
      title: title.trim(), description: description.trim(), price, category,
      slug: `${slugify(title)}-${id}`, location: { city, region, country: "Ethiopia" },
      specs: specs && typeof specs === "object" ? specs : {}, images: safeImages, status: "pending",
    }, { new: true, runValidators: true });
    if (!updated) return Response.json({ error: "Listing not found" }, { status: 404 });

    const retainedIds = new Set(safeImages.map((image: { publicId: string }) => image.publicId));
    const removedImages = (listing.images || []).filter((image: { publicId?: string }) => image.publicId && !retainedIds.has(image.publicId));
    await Promise.allSettled(removedImages.map((image: { publicId?: string }) => image.publicId ? cloudinary.uploader.destroy(image.publicId) : Promise.resolve()));
    return Response.json(updated);
  } catch {
    return Response.json({ error: "Failed to update listing" }, { status: 500 });
  }
}
