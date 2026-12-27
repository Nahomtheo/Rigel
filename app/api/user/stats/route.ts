import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Listing from "@/models/Listing";
import Conversation from "@/models/Conversation";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email })
      .select("_id profileViews")
      .lean();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const [listings, totalInquiries] = await Promise.all([
      Listing.find({ owner: user._id })
        .select("title category subcategory price views likesCount availability availabilityChangedAt createdAt")
        .lean(),
      Conversation.countDocuments({ members: user._id }),
    ]);

    let totalListingViews = 0;
    let totalLikes = 0;
    let soldCount = 0;
    let rentedCount = 0;
    let activeCount = 0;

    const categorySalesMap = new Map<
      string,
      { category: string; sold: number; rented: number; total: number }
    >();

    for (const item of listings) {
      totalListingViews += item.views || 0;
      totalLikes += item.likesCount || 0;

      if (item.availability === "sold") {
        soldCount += 1;
      } else if (item.availability === "rented") {
        rentedCount += 1;
      } else {
        activeCount += 1;
      }

      if (item.availability === "sold" || item.availability === "rented") {
        const cat = item.category || "other";
        const current = categorySalesMap.get(cat) || {
          category: cat,
          sold: 0,
          rented: 0,
          total: 0,
        };
        if (item.availability === "sold") current.sold += 1;
        if (item.availability === "rented") current.rented += 1;
        current.total += 1;
        categorySalesMap.set(cat, current);
      }
    }

    const topSoldCategories = Array.from(categorySalesMap.values()).sort(
      (a, b) => b.total - a.total
    );

    const soldItems = listings
      .filter((l) => l.availability === "sold" || l.availability === "rented")
      .sort(
        (a, b) =>
          new Date(b.availabilityChangedAt || b.createdAt).getTime() -
          new Date(a.availabilityChangedAt || a.createdAt).getTime()
      )
      .slice(0, 5)
      .map((l) => ({
        _id: l._id.toString(),
        title: l.title,
        category: l.category,
        price: l.price,
        availability: l.availability,
        views: l.views || 0,
        likesCount: l.likesCount || 0,
      }));

    const topLikedListings = [...listings]
      .sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0) || (b.views || 0) - (a.views || 0))
      .slice(0, 5)
      .map((l) => ({
        _id: l._id.toString(),
        title: l.title,
        category: l.category,
        price: l.price,
        availability: l.availability || "active",
        views: l.views || 0,
        likesCount: l.likesCount || 0,
      }));

    return NextResponse.json({
      success: true,
      data: {
        profileViews: user.profileViews || 0,
        totalListingViews,
        totalLikes,
        totalInquiries,
        totalListings: listings.length,
        activeCount,
        soldCount,
        rentedCount,
        topSoldCategories,
        soldItems,
        topLikedListings,
      },
    });
  } catch (error) {
    console.error("Get user stats error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch statistics" },
      { status: 500 }
    );
  }
}
