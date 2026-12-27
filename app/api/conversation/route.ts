import { connectDB } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Conversation from "@/models/Conversation";
import User from "@/models/User";
import mongoose from "mongoose";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  let userId = (session.user as { id?: string }).id;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    const user = await User.findOne({ email: session.user.email }).select("_id").lean();
    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }
    userId = user._id.toString();
  }

  const conversations = await Conversation.find({
    members: userId,
  })
    .sort({ lastMessageAt: -1 })
    .populate("listingId")
    .populate("members", "name brandName profileImage")
    .lean();

  return Response.json(conversations);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const user = await User.findOne({ email: session.user.email }).select("_id");
  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  const { buyerId, sellerId, listingId } = await req.json();
  if (
    typeof buyerId !== "string" ||
    typeof sellerId !== "string" ||
    typeof listingId !== "string" ||
    !mongoose.Types.ObjectId.isValid(buyerId) ||
    !mongoose.Types.ObjectId.isValid(sellerId) ||
    !mongoose.Types.ObjectId.isValid(listingId)
  ) {
    return Response.json({ error: "Invalid conversation parameters" }, { status: 400 });
  }

  const userId = user._id.toString();
  if (userId !== buyerId && userId !== sellerId) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  let conversation = await Conversation.findOne({
    members: { $all: [buyerId, sellerId] },
    listingId,
  });

  if (!conversation) {
    conversation = await Conversation.create({
      members: [
        new mongoose.Types.ObjectId(buyerId),
        new mongoose.Types.ObjectId(sellerId),
      ],
      listingId,
      lastMessage: "",
      lastMessageAt: new Date(),
      unreadCounts: {
        [buyerId]: 0,
        [sellerId]: 0,
      },
    });
  }

  return Response.json(conversation);
}
