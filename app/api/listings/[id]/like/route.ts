import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import Listing from "@/models/Listing";
import User from "@/models/User";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, error: "Sign in to like listings" },
        { status: 401 }
      );
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Listing not found" },
        { status: 404 }
      );
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email }).select("_id");
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const listing = await Listing.findById(id).select("likedBy likesCount");
    if (!listing) {
      return NextResponse.json(
        { success: false, error: "Listing not found" },
        { status: 404 }
      );
    }

    const userIdStr = user._id.toString();
    const currentLikedBy: mongoose.Types.ObjectId[] = Array.isArray(listing.likedBy)
      ? listing.likedBy
      : [];
    const alreadyLiked = currentLikedBy.some(
      (likerId) => likerId.toString() === userIdStr
    );

    const updated = await Listing.findByIdAndUpdate(
      id,
      alreadyLiked
        ? { $pull: { likedBy: user._id } }
        : { $addToSet: { likedBy: user._id } },
      { new: true, select: "likedBy" }
    );

    const likesCount = Array.isArray(updated?.likedBy) ? updated.likedBy.length : 0;
    await Listing.updateOne({ _id: id }, { $set: { likesCount } });

    return NextResponse.json({
      success: true,
      data: {
        liked: !alreadyLiked,
        likesCount,
      },
    });
  } catch (error) {
    console.error("Toggle like error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update like" },
      { status: 500 }
    );
  }
}
