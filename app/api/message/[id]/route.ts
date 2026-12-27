import { connectDB } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import User from "@/models/User";
import mongoose from "mongoose";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return Response.json({ error: "Invalid conversation ID" }, { status: 400 });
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

  const convo = await Conversation.findById(id).select("members").lean();
  if (!convo) {
    return Response.json({ error: "Conversation not found" }, { status: 404 });
  }

  const isMember = convo.members.some(
    (memberId: mongoose.Types.ObjectId) => memberId.toString() === userId
  );
  if (!isMember) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const messages = await Message.find({ conversationId: id })
    .sort({ createdAt: 1 })
    .lean();
  return Response.json(messages);
}
