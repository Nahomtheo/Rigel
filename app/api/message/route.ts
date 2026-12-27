import { connectDB } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Message from "@/models/Message";
import Conversation from "@/models/Conversation";
import User from "@/models/User";
import mongoose from "mongoose";
import Pusher from "pusher";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER!,
  useTLS: true,
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  let senderId = (session.user as { id?: string }).id;
  if (!senderId || !mongoose.Types.ObjectId.isValid(senderId)) {
    const user = await User.findOne({ email: session.user.email }).select("_id").lean();
    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }
    senderId = user._id.toString();
  }

  const { conversationId, text } = await req.json();
  if (
    typeof conversationId !== "string" ||
    !mongoose.Types.ObjectId.isValid(conversationId) ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 4000
  ) {
    return Response.json({ error: "Invalid message payload" }, { status: 400 });
  }

  const convo = await Conversation.findById(conversationId);
  if (!convo) {
    return Response.json({ error: "Conversation not found" }, { status: 404 });
  }

  const isMember = convo.members.some(
    (memberId: mongoose.Types.ObjectId) => memberId.toString() === senderId
  );
  if (!isMember) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const trimmedText = text.trim();
  convo.lastMessage = trimmedText;
  convo.lastMessageAt = new Date();

  convo.members.forEach((memberId: mongoose.Types.ObjectId) => {
    const idStr = memberId.toString();
    if (idStr !== senderId) {
      convo.unreadCounts.set(idStr, (convo.unreadCounts.get(idStr) || 0) + 1);
    }
  });

  const [message] = await Promise.all([
    Message.create({
      conversationId,
      senderId,
      text: trimmedText,
    }),
    convo.save(),
  ]);

  await Promise.all([
    pusher.trigger(`chat-${conversationId}`, "new-message", message),
    pusher.trigger("inbox", "update", { conversationId }),
  ]);

  return Response.json(message);
}
