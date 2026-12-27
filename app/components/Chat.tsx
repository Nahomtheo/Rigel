"use client";

import { useEffect, useRef, useState } from "react";
import Pusher from "pusher-js";
import LogoLoader from "./LogoLoader";

type Message = {
  _id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
};

type Props = {
  conversationId: string;
  userId: string;
};

export default function Chat({
  conversationId,
  userId,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);

  const [text, setText] = useState("");

  const [loading, setLoading] = useState(true);

  const bottomRef = useRef<HTMLDivElement | null>( null );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sendingRef = useRef(false);

  const fetchMessages = async () => {
    try {
      const res = await fetch(`/api/message/${conversationId}`, {
        method: "GET",
      });
      if (!res.ok) throw new Error("Could not load messages");
      const data = await res.json();
      setMessages((current) => {
        const byId = new Map(current.map((message) => [message._id, message]));
        for (const message of Array.isArray(data) ? data : []) byId.set(message._id, message);
        return [...byId.values()].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // mark as read
  useEffect(() => {
    fetch("/api/conversation/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId }),
    });
  }, [conversationId]);

  // initial fetch
  useEffect(() => {
    setLoading(true);
    fetchMessages();
  }, [conversationId]);

  // realtime listener
  useEffect(() => {
    const pusher = new Pusher(
      process.env.NEXT_PUBLIC_PUSHER_KEY!,
      {
        cluster:
          process.env
            .NEXT_PUBLIC_PUSHER_CLUSTER!,
      }
    );

    const channel = pusher.subscribe(
      `chat-${conversationId}`
    );

    channel.bind("new-message", (data: Message) => {
      setMessages((prev) =>
        prev.some((m) => m._id === data._id) ? prev : [...prev, data]
      );
    });

    return () => {
      channel.unbind_all();
      channel.unsubscribe();

      pusher.disconnect();
    };
  }, [conversationId]);

  // auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "instant",
    });
  }, [messages]);

  const send = async () => {
    const messageText = text.trim();
    if (!messageText || sendingRef.current) return;
    sendingRef.current = true;

    const tempId = `temp-${Date.now()}`;
    const tempMessage: Message = {
      _id: tempId,
      conversationId,
      senderId: userId,
      text: messageText,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempMessage]);
    setText("");

    try {
      const res = await fetch("/api/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId,
          text: tempMessage.text,
        }),
      });
      if (res.ok) {
        const saved: Message = await res.json();
        setMessages((prev) => {
          const withoutTempOrDuplicate = prev.filter(
            (m) => m._id !== tempId && m._id !== saved._id
          );
          return [...withoutTempOrDuplicate, saved].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        });
      } else {
        setMessages((prev) => prev.filter((m) => m._id !== tempId));
      }
    } catch (error) {
      console.error(error);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
    } finally {
      sendingRef.current = false;
    }
  };
   

  if (loading) {
    return <LogoLoader label="Loading..." />;
  }
 


  return (
    <div className="mx-auto flex h-[calc(100dvh_-_var(--page-top)_-_var(--mobile-bottom-nav-space)_-_var(--keyboard-inset))] w-full min-w-0 max-w-3xl flex-col overflow-x-hidden bg-[#0d0a08] text-stone-100 md:h-[calc(100dvh-var(--page-top))]">
      {/* messages */}
      <div className="min-h-0 min-w-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-y-contain p-2 sm:p-6 space-y-3">
        {messages.map((m) => {
          const isMine = m.senderId.trim().toLowerCase() === userId.trim().toLowerCase();

          return (
            <div
              key={m._id}
              className={`flex w-full ${
                isMine
                  ? "justify-end"
                  : "justify-start"
              }`}
            >
              <div
                className={`max-w-[94%] md:max-w-[70%] break-words px-3 py-2 md:px-4 rounded-2xl shadow-sm ${
                  isMine
                    ? "bg-gradient-to-br from-amber-400 to-amber-600 text-stone-950 rounded-br-md"
                    : "bg-[#211a14] text-stone-100 border border-amber-900/30 rounded-bl-md"
                }`}
              >
                <p>{m.text}</p>

                <p className="text-[10px] mt-1 opacity-70">
                  {new Date(
                    m.createdAt
                  ).toLocaleTimeString()}
                </p>
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* input */}
      <div className="flex gap-2 border-t border-amber-900/30 bg-[#18130e] p-2 sm:p-4">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Type a message..."
          className="min-w-0 flex-1 bg-[#211a14] border border-amber-900/30 rounded-xl px-4 py-2 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30"
        />

        <button
          onClick={send}
          onPointerDown={(event) => event.preventDefault()}
          disabled={!text.trim()}
          className="bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-semibold px-4 sm:px-5 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Send
        </button>
      </div>
    </div>
  );
}
