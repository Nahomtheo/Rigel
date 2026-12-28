import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Listing from "@/models/Listing";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const user = await User.findById(id).lean();

    if (!user || user.isBanned) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    if (request.nextUrl.searchParams.get("countView") !== "0") {
      await User.updateOne({ _id: id }, { $inc: { profileViews: 1 } });
    }

    const session = await getServerSession(authOptions);
    const viewer = session?.user?.email
      ? await User.findOne({ email: session.user.email }).select("_id").lean()
      : null;
    const viewerId = viewer?._id?.toString();

    const rawListings = await Listing.find({
      owner: id,
      status: "approved",
      $or: [{ availability: "active" }, { availability: { $exists: false } }],
    })
      .select("title description price discountedPrice category subcategory isElectric isFeatured availability location images specs createdAt likesCount likedBy owner")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const listings = rawListings.map((item) => {
      const { likedBy, ...rest } = item as typeof item & { likedBy?: { toString(): string }[] };
      const isLiked = Boolean(
        viewerId && Array.isArray(likedBy) && likedBy.some((likerId) => likerId.toString() === viewerId)
      );
      return { ...rest, isLiked };
    });

    return NextResponse.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          name: user.brandName?.trim() || user.name,
          profileImage: user.profileImage || null,
          isPremium: user.isPremium,
          isVerified: user.verification?.status === "approved",
          memberSince: user.createdAt,
          phone:
            user.isPremium || user.showPhoneToNonPremium
              ? user.phone || null
              : null,
        },
        listings,
      },
    });
  } catch (error) {
    console.error("Error fetching public user profile:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch user" },
      { status: 500 }
    );
  }
}
