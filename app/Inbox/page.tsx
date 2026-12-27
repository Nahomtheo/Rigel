"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Pusher from "pusher-js";
import LogoLoader from "../components/LogoLoader";

type Member = {
  _id: string;
  name?: string;
  brandName?: string;
};

type Conversation = {
  _id: string;
  members: (string | Member)[];
  listingId?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCounts?: {
    [key: string]: number;
  };
};

export default function InboxPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id || "";

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConversations = async () => {
    try {
      const res = await fetch("/api/conversation");
      const data = await res.json();
      setConversations(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user?.email) {
      setLoading(false);
      return;
    }

    fetchConversations();

    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });

    const channel = pusher.subscribe("inbox");
    channel.bind("update", () => {
      fetchConversations();
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe("inbox");
      pusher.disconnect();
    };
  }, [session?.user?.email, status]);

  if (loading) {
    return <LogoLoader label="Loading..." />;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 pb-4 pt-[var(--page-top)]">
      <h1 className="text-2xl font-bold mb-5 text-[var(--ink)]">Inbox</h1>

      {conversations.length === 0 && (
        <p className="text-[var(--soft)]">No conversations yet</p>
      )}

      <div className="space-y-3">
        {conversations.map((conversation) => {
          const unread = userId ? conversation.unreadCounts?.[userId] || 0 : 0;
          const otherMember = conversation.members.find((m) =>
            typeof m === "string" ? m !== userId : m._id !== userId
          );
          const otherName =
            typeof otherMember === "string"
              ? otherMember
              : otherMember?.brandName || otherMember?.name || "Marketplace User";

          return (
            <button
              key={conversation._id}
              type="button"
              onClick={() => router.push(`/chat/${conversation._id}`)}
              className="w-full text-left glass p-4 flex items-center justify-between gap-3 hover:border-[var(--main)]/40 transition-all"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[var(--ink)] truncate">
                  {otherName}
                </p>
                <p className="text-sm text-[var(--soft)] truncate">
                  {conversation.lastMessage || "No messages yet"}
                </p>
              </div>
              {unread > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--main)] text-[var(--on)] text-xs font-bold">
                  {unread}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
