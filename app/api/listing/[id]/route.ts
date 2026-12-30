import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";
import cloudinary from "@/lib/cloudinary";
import { deleteR2Images } from "@/lib/delete-r2";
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
    await deleteR2Images(listing.images || []);
    await Promise.allSettled((listing.images || []).map((image: { publicId?: string }) => image.publicId ? cloudinary.uploader.destroy(image.publicId) : Promise.resolve()));
    return Response.json({ message: "Listing deleted successfully" });
  } catch {
    return Response.json({ error: "Failed to delete listing" }, { status: 500 });
  }
}
