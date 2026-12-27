'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { MessageSquare, Search, Send, ArrowLeft, Package } from 'lucide-react';
import Pusher from 'pusher-js';
import LogoLoader from '../components/LogoLoader';

type Conversation = {
  _id: string;
  members: { _id: string; name: string; email: string; profileImage?: string }[];
  listingId?: { _id: string; title: string; price: number; images?: string[] };
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCounts?: { [key: string]: number };
};

type Message = {
  _id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
};

const avatar =
  'w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center text-amber-50 font-semibold border border-amber-500/30';
const field =
  'bg-[#211a14] border border-amber-900/30 text-base md:text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500';

const clock = (d: string) =>
  new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

const formatDate = (d: string) => {
  const date = new Date(d);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export default function ChatPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const userId: string = (session?.user as { id?: string } | undefined)?.id ?? '';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const activeId = useRef<string | undefined>(undefined);
  const selectedId = selected?._id;

  const fetchConversations = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/conversation');
      if (!res.ok) throw new Error('Could not load conversations');
      const data = await res.json();
      setConversations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const markRead = (conversationId: string) => {
    fetch('/api/conversation/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId }),
    }).catch(console.error);
    setConversations(prev =>
      prev.map(c =>
        c._id === conversationId
          ? { ...c, unreadCounts: { ...c.unreadCounts, [userId]: 0 } }
          : c
      )
    );
  };

  const fetchMessages = async (conversationId: string) => {
    try {
      const res = await fetch(`/api/message/${conversationId}`);
      if (!res.ok) throw new Error('Could not load messages');
      const data: Message[] = await res.json();
      // Ignore a reply for a chat the user has already left
      if (activeId.current !== conversationId || !Array.isArray(data)) return;
      setMessages(prev => {
        const byId = new Map([...prev, ...data].map(m => [m._id, m]));
        return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      });
    } catch (err) {
      console.error(err);
      setError('Could not load messages. Open the chat again to retry.');
    }
  };

  useEffect(() => {
    if (session?.user?.email) fetchConversations();
  }, [session?.user?.email]);

  useEffect(() => {
    activeId.current = selectedId;
    setMessages([]);
    setNewMessage('');
    setError('');
    if (!selectedId) return;
    fetchMessages(selectedId);
    markRead(selectedId);
  }, [selectedId]);

  // Scroll only the message list, never the whole page
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  // Stay at the latest message when the keyboard resizes the screen
  useEffect(() => {
    const viewport = window.visualViewport;
    const onResize = () => {
      const list = listRef.current;
      if (list) list.scrollTop = list.scrollHeight;
    };
    viewport?.addEventListener('resize', onResize);
    return () => viewport?.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!session?.user?.email) return;

    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });
    pusher.subscribe('inbox').bind('update', () => fetchConversations(true));

    if (selectedId) {
      pusher.subscribe(`chat-${selectedId}`).bind('new-message', (data: Message) => {
        if (activeId.current !== data.conversationId) return;
        setMessages(prev => (prev.some(m => m._id === data._id) ? prev : [...prev, data]));
        if (data.senderId !== userId) markRead(data.conversationId);
      });
    }

    return () => pusher.disconnect();
  }, [session?.user?.email, selectedId]);

  const sendMessage = async () => {
    const text = newMessage.trim();
    if (!text || !selected || !userId) return;

    const conversationId = selected._id;
    const tempId = `temp-${Date.now()}`;
    const createdAt = new Date().toISOString();

    setError('');
    setNewMessage('');
    setMessages(prev => [...prev, { _id: tempId, conversationId, senderId: userId, text, createdAt }]);

    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, senderId: userId, text }),
      });
      if (!res.ok) throw new Error('Send failed');
      const saved: Message = await res.json();
      setMessages(prev =>
        prev.filter(m => m._id !== saved._id).map(m => (m._id === tempId ? saved : m))
      );
      setConversations(prev =>
        prev.map(c =>
          c._id === conversationId ? { ...c, lastMessage: text, lastMessageAt: createdAt } : c
        )
      );
    } catch (err) {
      console.error(err);
      if (activeId.current !== conversationId) return;
      setMessages(prev => prev.filter(m => m._id !== tempId));
      setNewMessage(current => current || text);
      setError('Message not sent. Please try again.');
    }
  };

  const otherUser = (c: Conversation) =>
    c.members.find(m => m._id !== (userId || session?.user?.email));

  const search = searchQuery.trim().toLowerCase();
  const filtered = conversations.filter(c =>
    [otherUser(c)?.name, c.lastMessage, c.listingId?.title].some(v =>
      (v ?? '').toLowerCase().includes(search)
    )
  );

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d0a08] text-center px-4">
        <div>
          <h1 className="text-2xl font-bold text-amber-50 mb-2">Please sign in</h1>
          <p className="text-amber-200/60">You need to be signed in to view your messages</p>
          <button
            onClick={() => router.push('/login')}
            className="mt-4 px-6 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-lg"
          >
            Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
      <div className="flex h-[calc(100dvh_-_var(--mobile-bottom-nav-space)_-_var(--keyboard-inset))] w-full min-w-0 flex-col overflow-hidden bg-[#0d0a08] pt-[var(--page-top)] text-stone-100 md:h-dvh">
      <header
        className={`${selected ? 'hidden md:flex' : 'flex'} h-16 shrink-0 items-center justify-between border-b border-amber-900/30 bg-[#18130e] px-4 sm:px-6`}
      >
        <h1 className="text-2xl font-bold text-amber-50">Messages</h1>
        <button
          onClick={() => router.push('/dashboard')}
          className="py-2 text-stone-300 hover:text-amber-300 font-medium"
        >
          Dashboard
        </button>
      </header>

      <main className="mx-auto min-h-0 w-full min-w-0 max-w-7xl flex-1 overflow-x-hidden px-0 md:p-6">
        <div className="grid h-full min-w-0 grid-cols-1 grid-rows-1 overflow-hidden border-amber-900/30 md:grid-cols-3 md:rounded-xl md:border md:shadow-xl">
          <aside
            className={`${selected ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-r border-amber-900/30 bg-[#18130e]`}
          >
            <div className="relative p-3 border-b border-amber-900/30">
              <Search className="w-4 h-4 absolute left-6 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="search"
                aria-label="Search messages"
                placeholder="Search messages..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className={`w-full rounded-lg py-2 pl-9 pr-4 ${field}`}
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {loading ? (
                <div className="flex justify-center p-8">
                  <LogoLoader label="Loading..." fullScreen={false} />
                </div>
              ) : filtered.length === 0 ? (
                <p className="p-8 text-center text-stone-400">
                  {search ? 'No matching conversations' : 'No messages yet. Start one from a listing.'}
                </p>
              ) : (
                filtered.map(c => {
                  const unread = c.unreadCounts?.[userId] || 0;
                  return (
                    <button
                      key={c._id}
                      onClick={() => setSelected(c)}
                      className={`flex w-full items-start gap-3 border-b border-l-4 border-b-amber-900/20 p-4 text-left ${
                        selectedId === c._id
                          ? 'border-l-amber-500 bg-amber-500/15'
                          : 'border-l-transparent hover:bg-[#211a14]'
                      }`}
                    >
                      <span className={avatar}>{otherUser(c)?.name?.charAt(0) || 'U'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between gap-2">
                          <span className="truncate font-medium text-amber-100">
                            {otherUser(c)?.name || 'Unknown user'}
                          </span>
                          {c.lastMessageAt && (
                            <span className="shrink-0 text-xs text-stone-500">
                              {formatDate(c.lastMessageAt) === 'Today'
                                ? clock(c.lastMessageAt)
                                : formatDate(c.lastMessageAt)}
                            </span>
                          )}
                        </span>
                        {c.listingId && (
                          <span className="flex items-center text-xs text-amber-400">
                            <Package className="w-3 h-3 mr-1 shrink-0" />
                            <span className="truncate">{c.listingId.title}</span>
                          </span>
                        )}
                        <span className="block truncate text-sm text-stone-400">
                          {c.lastMessage || 'No messages yet'}
                        </span>
                      </span>
                      {unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-bold text-stone-950">
                          {unread}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section
            className={`${selected ? 'grid grid-rows-[auto_minmax(0,1fr)_auto]' : 'hidden md:flex'} min-h-0 min-w-0 bg-[#0d0a08] md:col-span-2`}
          >
            {selected ? (
              <>
                <div className="flex shrink-0 items-center gap-3 border-b border-amber-900/30 bg-[#18130e] p-3">
                  <button
                    onClick={() => setSelected(null)}
                    aria-label="Back to messages"
                    className="md:hidden p-2 text-stone-400 hover:text-amber-200"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <span className={avatar}>{otherUser(selected)?.name?.charAt(0) || 'U'}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-amber-100">
                      {otherUser(selected)?.name || 'Unknown user'}
                    </p>
                    {selected.listingId && (
                      <p className="truncate text-xs text-amber-400">{selected.listingId.title}</p>
                    )}
                  </div>
                </div>

                <div
                  ref={listRef}
                  className="min-h-0 min-w-0 touch-pan-y space-y-2 overflow-x-hidden overflow-y-auto overscroll-y-contain p-2 md:p-4"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  {messages.map((m, i) => {
                    const mine = m.senderId === userId;
                    const day = formatDate(m.createdAt);
                    const newDay = i === 0 || formatDate(messages[i - 1].createdAt) !== day;
                    return (
                      <div key={m._id}>
                        {newDay && <p className="py-2 text-center text-xs text-stone-500">{day}</p>}
                        <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[94%] break-words rounded-2xl px-3 py-2 shadow-md md:max-w-[70%] md:px-4 ${
                              mine
                                ? 'rounded-br-md bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950'
                                : 'rounded-bl-md border border-amber-900/30 bg-[#18130e]'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words text-sm">{m.text}</p>
                            <p className={`mt-1 text-right text-[11px] ${mine ? 'text-stone-900/70' : 'text-stone-400'}`}>
                              {m._id.startsWith('temp-') ? 'Sending...' : clock(m.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="shrink-0 border-t border-amber-900/30 bg-[#18130e] p-2 md:p-3">
                  {error && <p role="alert" className="mb-2 text-sm text-red-400">{error}</p>}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Message"
                      enterKeyHint="send"
                      value={newMessage}
                      onChange={e => setNewMessage(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) sendMessage();
                      }}
                      placeholder="Type a message..."
                      className={`min-w-0 flex-1 rounded-full px-4 py-2 ${field}`}
                    />
                    <button
                      onMouseDown={e => e.preventDefault()}
                      onClick={sendMessage}
                      disabled={!newMessage.trim()}
                      aria-label="Send"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-stone-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center text-stone-400">
                <MessageSquare className="w-16 h-16 mb-4 text-stone-600" />
                <p className="text-lg font-medium text-amber-100">Select a conversation</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
