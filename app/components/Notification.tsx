"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";

type NotificationConversation = {
  _id: string;
  members?: { _id: string; name?: string; brandName?: string }[];
  lastMessage?: string;
  lastMessageAt?: string;
  updatedAt?: string;
};

export default function Notification() {
  const { data: session } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;

  const [data, setData] = useState<NotificationConversation[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!session?.user?.email) return;

    const loadConversations = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/conversation", { method: "GET" });
        const datas = await res.json();
        setData(Array.isArray(datas) ? datas : []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    loadConversations();
  }, [session?.user?.email, userId]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] p-6 pt-[var(--page-top)]">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-[var(--ink)]">
            Conversations
          </h1>
        </div>

        {!loading && data.length === 0 && (
          <div className="glass p-10 text-center">
            <p className="text-[var(--soft)] text-lg">No conversations yet</p>
          </div>
        )}

        <div className="space-y-4">
          {data.map((conversation) => (
            <div
              key={conversation._id}
              className="glass p-5 transition-all hover:border-[var(--main)]/40"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[var(--soft)]">
                    From
                  </p>
                  <h2 className="text-lg font-semibold text-[var(--ink)]">
                    {conversation.members?.[0]?.brandName ||
                      conversation.members?.[0]?.name ||
                      "Unknown User"}
                  </h2>
                </div>

                <div className="text-right">
                  <p className="text-xs uppercase tracking-wider text-[var(--soft)]">
                    To
                  </p>
                  <h2 className="text-lg font-semibold text-[var(--ink)]">
                    {conversation.members?.[1]?.brandName ||
                      conversation.members?.[1]?.name ||
                      "Unknown User"}
                  </h2>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--card)]/70 p-4">
                <p className="text-xs uppercase tracking-wider text-[var(--soft)] mb-1">
                  Last Message
                </p>
                <p className="text-[var(--ink)]">
                  {conversation.lastMessage || "No message yet"}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs text-[var(--soft)]">
                  {new Date(
                    conversation.lastMessageAt || conversation.updatedAt || Date.now()
                  ).toLocaleString()}
                </p>

                <Link
                  href={`/chat/${conversation._id}`}
                  className="px-4 py-2 rounded-full bg-[var(--main)] text-[var(--on)] font-semibold text-sm hover:brightness-110 transition-all"
                >
                  Open Chat
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
