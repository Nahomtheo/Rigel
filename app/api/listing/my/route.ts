import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return Response.json({ error: "Unauthorized" }, { status: 401 });
    await connectDB();
    const user = await User.findOne({ email: session.user.email }).select("_id");
    if (!user) return Response.json({ error: "User not found" }, { status: 404 });

    const listings = await Listing.find({ owner: user._id })
      .select("title price discountedPrice category subcategory isElectric isFeatured availability location images createdAt owner status likesCount")
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("owner", "name brandName profileImage")
      .lean();
    return Response.json(listings);
  } catch {
    return Response.json({ error: "Failed to fetch listings" }, { status: 500 });
  }
}
