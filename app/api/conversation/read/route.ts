import { connectDB } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Conversation from "@/models/Conversation";
import User from "@/models/User";
import mongoose from "mongoose";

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

  const { conversationId } = await req.json();
  if (typeof conversationId !== "string" || !mongoose.Types.ObjectId.isValid(conversationId)) {
    return Response.json({ error: "Invalid conversationId" }, { status: 400 });
  }

  const convo = await Conversation.findById(conversationId);
  if (!convo) {
    return Response.json({ error: "Conversation not found" }, { status: 404 });
  }

  const userId = user._id.toString();
  const isMember = convo.members.some(
    (memberId: mongoose.Types.ObjectId) => memberId.toString() === userId
  );
  if (!isMember) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  convo.unreadCounts.set(userId, 0);
  await convo.save();

  return Response.json({ success: true });
}
