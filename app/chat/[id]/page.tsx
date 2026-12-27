
import Chat from "@/app/components/Chat";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [session, { id: conversationId }] = await Promise.all([
    getServerSession(authOptions),
    params,
  ]);

  let userId = (session?.user as { id?: string } | undefined)?.id;
  if (session?.user?.email) {
    await connectDB();
    const user = await User.findOne({ email: session.user.email }).select("_id").lean();
    userId = user?._id.toString() ?? userId;
  }
  
  return (
    <Chat
      conversationId={conversationId}
      userId={userId ?? ""}
    />
  );
}
