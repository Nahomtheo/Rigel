'use client';

import { useState, useEffect, useRef } from 'react';
import { signOut, useSession } from 'next-auth/react';
import Pusher from 'pusher-js';
import { 
  User, 
  Phone, 
  Mail, 
  Crown, 
  Settings, 
  Bell, 
  Shield, 
  LogOut,
  Check,
  AlertCircle,
  CreditCard,
  MessageSquare,
  Send,
  Edit3,
  Save,
  X,
  Search,
  Plus,
  BarChart3,
  Eye,
  Heart,
  ShoppingBag,
  TrendingUp
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

type Conversation = {
  _id: string;
  members: { _id: string; name: string; email: string }[];
  listingId?: { _id: string; title: string; price: number };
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

type UserStats = {
  profileViews: number;
  totalListingViews: number;
  totalLikes: number;
  totalInquiries: number;
  totalListings: number;
  activeCount: number;
  soldCount: number;
  rentedCount: number;
  topSoldCategories: { category: string; sold: number; rented: number; total: number }[];
  soldItems: {
    _id: string;
    title: string;
    category: string;
    price: number;
    availability: string;
    views: number;
    likesCount: number;
  }[];
  topLikedListings: {
    _id: string;
    title: string;
    category: string;
    price: number;
    availability: string;
    views: number;
    likesCount: number;
  }[];
};

const SHOW_PREMIUM = false;

export default function DashboardPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [premiumStatus, setPremiumStatus] = useState({
    isPremium: false,
    premiumExpiry: null as string | null,
    showPhoneToNonPremium: true,
  });
  const [activeTab, setActiveTab] = useState('profile');
  const [userPhone, setUserPhone] = useState('');
  const [brandName, setBrandName] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [profileImageUploading, setProfileImageUploading] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeofDocument, setTypeofDocument] = useState('');
  const [verificationID, setVerificationID] = useState({ url: '', publicId: '' });
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const fetchPremiumStatus = async () => {
    try {
      const response = await fetch('/api/premium/upgrade');
      const data = await response.json();
      if (data.success) {
        setPremiumStatus(data.data);
      }
    } catch (error) {
      console.error('Error fetching premium status:', error);
    }
  };

  const uploadedImage = async (file: File, folder: 'profiles' | 'verification') => {
    try {
      const resp = await fetch(
        "/api/cloudflare-r2/upload",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            files: [
              {
                name: file.name,
                type: file.type,
                size: file.size,
              },
            ],
            folder,
          }),
        }
      );

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not prepare image upload');

      const img = data.data[0];

      const uploadResponse = await fetch(
        img.UploadUrl,
        {
          method: "PUT",
          headers: {
            "Content-Type": file.type,
          },
          body: file,
        }
      );

      if (!uploadResponse.ok) {
        throw new Error(
          `Failed to upload ${file.name}`
        );
      }
      return {
        url: `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL}/${img.key}`,
        publicId: img.key,
      };
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  const onClickVerification = async () => {
    try {
      if (!verificationID.url || !typeofDocument) {
        alert('Please upload a document and select its type.');
        return;
      }
      setLoading(true);
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          verificationID,
          typeofDocument
        }),
      });
    } catch (error) {
      console.error('Error verifying user:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const response = await fetch('/api/user/profile');
      const data = await response.json();
      if (data.success) {
        setUserPhone(data.user.phone || '');
        setBrandName(data.user.brandName || '');
        setProfileImage(data.user.profileImage || '');
        setPremiumStatus(prev => ({
          ...prev,
          showPhoneToNonPremium: data.user.showPhoneToNonPremium,
        }));
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  const fetchConversations = async (silent = false) => {
    if (!session?.user?.email) return;
    if (!silent) setConversationsLoading(true);
    try {
      const res = await fetch('/api/conversation');
      const data = await res.json();
      setConversations(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      if (!silent) setConversationsLoading(false);
    }
  };

  const fetchMessages = async (conversationId: string) => {
    try {
      const [res] = await Promise.all([
        fetch(`/api/message/${conversationId}`),
        fetch('/api/conversation/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ conversationId }),
        }),
      ]);
      const data = await res.json();
      setMessages(Array.isArray(data) ? data : []);

      const uid = (session?.user as { id?: string } | undefined)?.id;
      if (uid) {
        setConversations(prev =>
          prev.map(c =>
            c._id === conversationId
              ? { ...c, unreadCounts: { ...(c.unreadCounts || {}), [uid]: 0 } }
              : c
          )
        );
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const sendMessage = async () => {
    const uid = (session?.user as { id?: string } | undefined)?.id;
    if (!newMessage.trim() || !selectedConversation || !uid) return;

    const text = newMessage.trim();
    const tempId = `temp-${Date.now()}`;
    const tempMsg: Message = {
      _id: tempId,
      conversationId: selectedConversation._id,
      senderId: uid,
      text,
      createdAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, tempMsg]);
    setNewMessage('');
    setConversations(prev =>
      prev.map(c =>
        c._id === selectedConversation._id
          ? { ...c, lastMessage: text, lastMessageAt: tempMsg.createdAt }
          : c
      )
    );

    try {
      const response = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: selectedConversation._id,
          text,
        }),
      });

      if (response.ok) {
        const saved: Message = await response.json();
        setMessages(prev => {
          const withoutDup = prev.filter(m => m._id !== saved._id);
          return withoutDup.map(m => (m._id === tempId ? saved : m));
        });
      } else {
        setMessages(prev => prev.filter(m => m._id !== tempId));
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => prev.filter(m => m._id !== tempId));
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchUserStats = async () => {
    setStatsLoading(true);
    try {
      const response = await fetch('/api/user/stats');
      const data = await response.json();
      if (data.success) {
        setUserStats(data.data);
      }
    } catch (error) {
      console.error('Error fetching user stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    if (SHOW_PREMIUM) {
      fetchPremiumStatus();
    }
    fetchUserProfile();
    fetchUserStats();
  }, []);

  useEffect(() => {
    if (session?.user?.email) {
      fetchConversations();
    }
  }, [session?.user?.email]);

  const selectedConversationId = selectedConversation?._id;

  useEffect(() => {
    if (selectedConversationId) {
      fetchMessages(selectedConversationId);
    }
  }, [selectedConversationId]);

  useEffect(() => {
    if (!session?.user?.email) return;

    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });

    const inboxChannel = pusher.subscribe('inbox');
    inboxChannel.bind('update', () => {
      fetchConversations(true);
    });

    return () => {
      inboxChannel.unbind_all();
      pusher.unsubscribe('inbox');
      pusher.disconnect();
    };
  }, [session?.user?.email]);

  useEffect(() => {
    if (!session?.user?.email || !selectedConversationId) return;

    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });

    const channel = pusher.subscribe(`chat-${selectedConversationId}`);
    channel.bind('new-message', (data: Message) => {
      setMessages(prev => (prev.some(m => m._id === data._id) ? prev : [...prev, data]));
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`chat-${selectedConversationId}`);
      pusher.disconnect();
    };
  }, [session?.user?.email, selectedConversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleUpgradeToPremium = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/premium/upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ paymentMethod: 'demo' }),
      });

      const data = await response.json();
      if (data.success) {
        setPremiumStatus(data.data);
        alert('Successfully upgraded to Premium!');
      }
    } catch (error) {
      console.error('Upgrade error:', error);
      alert('Failed to upgrade. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePhoneVisibility = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          showPhoneToNonPremium: !premiumStatus.showPhoneToNonPremium 
        }),
      });
      
      const data = await response.json();
      if (data.success) {
        setPremiumStatus(prev => ({
          ...prev,
          showPhoneToNonPremium: data.user.showPhoneToNonPremium,
        }));
      }
    } catch (error) {
      console.error('Error updating preference:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEditPhone = () => {
    setPhoneInput(userPhone);
    setEditingPhone(true);
  };

  const handleSavePhone = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneInput }),
      });
      
      const data = await response.json();
      if (data.success) {
        setUserPhone(data.user.phone);
        setEditingPhone(false);
        alert('Phone number updated successfully!');
      }
    } catch (error) {
      console.error('Error updating phone:', error);
      alert('Failed to update phone number');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBrandName = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save brand name');
      setBrandName(data.user.brandName || '');
      alert('Brand name updated successfully.');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not save brand name');
    } finally {
      setLoading(false);
    }
  };

  const handleProfileImageUpload = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      alert('Choose a JPEG, PNG, or WebP image smaller than 5 MB.');
      return;
    }
    setProfileImageUploading(true);
    try {
      const uploaded = await uploadedImage(file, 'profiles');
      const baseUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.replace(/\/$/, '') || '';
      const imageUrl = `${baseUrl}/${uploaded.publicId}`;
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileImage: imageUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save profile picture');
      setProfileImage(data.user.profileImage || imageUrl);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not upload profile picture');
    } finally {
      setProfileImageUploading(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingPhone(false);
    setPhoneInput('');
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return null;
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatMessageDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return formatTime(dateString);
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return date.toLocaleDateString('en-US', { weekday: 'short' });
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getOtherUser = (conversation: Conversation) => {
    const userId = (session?.user as any)?.id || session?.user?.email;
    return conversation.members.find(m => m._id !== userId);
  };

  const filteredConversations = conversations.filter(convo => {
    const otherUser = getOtherUser(convo);
    const listingTitle = convo.listingId?.title || '';
    const searchTerm = searchQuery.toLowerCase();
    return (
      otherUser?.name?.toLowerCase().includes(searchTerm) ||
      convo.lastMessage?.toLowerCase().includes(searchTerm) ||
      listingTitle.toLowerCase().includes(searchTerm)
    );
  });

  const getInitials = (name?: string | null) => {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  const currentUserId = (session?.user as { id?: string } | undefined)?.id;
  const unreadNotificationCount = conversations.reduce(
    (sum, convo) => sum + (currentUserId ? convo.unreadCounts?.[currentUserId] || 0 : 0),
    0
  );

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'stats', label: 'Statistics', icon: BarChart3 },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    ...(SHOW_PREMIUM ? [{ id: 'premium', label: 'Premium', icon: Crown }] : []),
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
  ];

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d0a08] text-stone-100">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-amber-50 mb-2">Please sign in</h1>
          <p className="text-amber-200/60">You need to be signed in to view your dashboard</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0d0a08] text-stone-100 pt-[var(--page-top)]">
      {/* Header */}
      <header className="bg-[#18130e] border-b border-amber-900/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <h1 className="text-2xl font-bold text-amber-50">Dashboard</h1>
            <div className="flex items-center space-x-4">
              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                aria-label="Notifications"
                className="relative p-2 text-[var(--soft)] hover:text-[var(--main)] transition-colors"
              >
                <Bell className="w-6 h-6" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[var(--main)] text-[var(--on)] text-[10px] font-bold flex items-center justify-center">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>
              <div className="relative w-8 h-8 rounded-full overflow-hidden bg-[var(--main)]/20 flex items-center justify-center text-[var(--main)] text-xs font-bold border border-[var(--main)]/40">
                {profileImage ? (
                  <Image src={profileImage} alt="Profile" fill sizes="32px" className="object-cover" />
                ) : (
                  getInitials(brandName || session.user?.name)
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <nav className="space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                      activeTab === tab.id
                        ? 'bg-amber-500/15 border border-amber-500/80 text-amber-300 font-semibold shadow-sm'
                        : 'text-stone-300 hover:bg-[#211a14] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${activeTab === tab.id ? 'text-[var(--main)]' : 'text-[var(--soft)]'}`} />
                    <span className="flex-1 text-left">{tab.label}</span>
                    {'badge' in tab && typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--main)] text-[var(--on)] text-[11px] font-bold">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* User Card */}
            <div className="mt-8 bg-[#18130e] border border-amber-900/30 rounded-xl shadow-xl p-6">
              <div className="flex items-center space-x-4 mb-4">
                <div className="relative w-16 h-16 flex-shrink-0 rounded-full overflow-hidden bg-[var(--main)]/20 flex items-center justify-center text-[var(--main)] text-xl font-bold border border-[var(--main)]/40">
                  {profileImage ? (
                    <Image src={profileImage} alt="Profile" fill sizes="64px" className="object-cover" />
                  ) : (
                    getInitials(brandName || session.user?.name)
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="font-semibold text-amber-100 truncate">{brandName || session.user?.name}</h2>
                  <p className="text-sm text-stone-400 truncate">{session.user?.email}</p>
                  {SHOW_PREMIUM && premiumStatus.isPremium && (
                    <div className="flex items-center text-amber-400 text-xs mt-1 font-medium">
                      <Crown className="w-3 h-3 mr-1" />
                      Premium Member
                    </div>
                  )}
                </div>
              </div>
              
              <button onClick={() => signOut({callbackUrl:"/"})} className="w-full flex items-center justify-center space-x-2 px-4 py-2 border border-red-900/50 text-red-400 bg-red-950/20 rounded-lg hover:bg-red-900/30 transition-colors text-sm font-medium">
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className="bg-[#18130e] border border-amber-900/30 rounded-xl shadow-xl p-6">
                <h2 className="text-xl font-semibold text-amber-100 mb-6">Profile Information</h2>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-amber-200/80 mb-2">Full Name</label>
                    <div className="flex items-center space-x-2">
                      <User className="w-5 h-5 text-amber-400/70" />
                      <input
                        type="text"
                        value={session.user?.name || ''}
                        readOnly
                        className="flex-1 px-4 py-2 border border-amber-900/30 rounded-lg bg-[#211a14] text-stone-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="brand-name" className="block text-sm font-medium text-amber-200/80 mb-2">Brand or display name</label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="brand-name"
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        maxLength={60}
                        placeholder={session.user?.name || 'Your shop or brand name'}
                        className="flex-1 px-4 py-2 border border-amber-900/30 rounded-lg bg-[#211a14] text-stone-100 placeholder:text-stone-500"
                      />
                      <button onClick={handleSaveBrandName} disabled={loading} className="px-4 py-2 rounded-lg bg-amber-500 text-stone-950 font-semibold disabled:opacity-60">Save name</button>
                    </div>
                    <p className="mt-1 text-xs text-stone-400">This name appears on your public profile and listing cards. Leave it empty to use your account name.</p>
                  </div>

                  <div>
                    <label htmlFor="profile-picture" className="block text-sm font-medium text-[var(--ink)] mb-2">Profile picture</label>
                    <div className="flex items-center gap-4">
                      <div className="relative h-20 w-20 flex-shrink-0">
                        <div className="relative h-full w-full overflow-hidden rounded-full border border-[var(--main)]/40 bg-[var(--main)]/20 flex items-center justify-center text-[var(--main)] text-2xl font-bold">
                          {profileImage ? (
                            <Image src={profileImage} alt="Your profile picture" fill sizes="80px" className="object-cover" />
                          ) : (
                            getInitials(brandName || session.user?.name)
                          )}
                        </div>
                        <label
                          htmlFor="profile-picture"
                          title="Upload profile picture"
                          aria-label="Upload profile picture"
                          className={`absolute -bottom-0.5 -right-0.5 h-7 w-7 rounded-full bg-[var(--main)] text-[var(--on)] border-2 border-[var(--card)] shadow-md flex items-center justify-center cursor-pointer hover:brightness-110 transition-all ${
                            profileImageUploading ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                        </label>
                      </div>
                      <input
                        id="profile-picture"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={profileImageUploading}
                        onChange={(e) => handleProfileImageUpload(e.target.files?.[0])}
                        className="sr-only"
                      />
                      <div className="text-xs text-[var(--soft)]">
                        <p className="font-medium text-[var(--main)]">
                          {profileImageUploading ? 'Uploading picture…' : 'Tap + to add or change photo'}
                        </p>
                        <p className="mt-0.5">JPEG, PNG, or WebP, up to 5 MB. Shown with your brand name on listings.</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-amber-200/80 mb-2">Email Address</label>
                    <div className="flex items-center space-x-2">
                      <Mail className="w-5 h-5 text-amber-400/70" />
                      <input
                        type="email"
                        value={session.user?.email || ''}
                        readOnly
                        className="flex-1 px-4 py-2 border border-amber-900/30 rounded-lg bg-[#211a14] text-stone-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-amber-200/80 mb-2">Phone Number</label>
                    <div className="flex items-center space-x-2">
                      <Phone className="w-5 h-5 text-amber-400/70" />
                      {editingPhone ? (
                        <>
                          <input
                            type="tel"
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="Enter phone number"
                            className="flex-1 px-4 py-2 bg-[#211a14] border border-amber-500 rounded-lg text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            autoFocus
                          />
                          <button
                            onClick={handleSavePhone}
                            disabled={loading}
                            className="p-2 bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold rounded-lg hover:from-amber-400 hover:to-amber-500 transition-colors disabled:opacity-50"
                          >
                            <Save className="w-5 h-5" />
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="p-2 bg-[#211a14] border border-amber-900/40 text-stone-300 rounded-lg hover:bg-[#282018] transition-colors"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <input
                            type="tel"
                            value={userPhone || 'Not set'}
                            readOnly
                            className="flex-1 px-4 py-2 border border-amber-900/30 rounded-lg bg-[#211a14] text-stone-300"
                          />
                          <button
                            onClick={handleEditPhone}
                            className="p-2 bg-amber-500/15 text-amber-300 border border-amber-500/40 rounded-lg hover:bg-amber-500/25 transition-colors"
                          >
                            <Edit3 className="w-5 h-5" />
                          </button>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-stone-400">
                      Your phone number is used for account verification and contact
                    </p>
                  </div>
                </div>

                <div className="mt-6 border-t border-amber-900/30 pt-6 space-y-4">
                  <label className="block text-sm font-medium text-amber-200/80">
                    Add your National ID or Passport
                  </label>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <select
                      value={typeofDocument}
                      onChange={(e) => setTypeofDocument(e.target.value)}
                      className="flex-1 px-4 py-2 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="" className="text-stone-400">Select Document Type</option>
                      <option value="nationalId" className="bg-[#18130e] text-stone-100">National ID</option>
                      <option value="passport" className="bg-[#18130e] text-stone-100">Passport</option>
                    </select>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          uploadedImage(e.target.files[0], 'verification').then(setVerificationID).catch((error) => alert(error instanceof Error ? error.message : 'Could not upload document'));
                        }
                      }}
                      className="flex-1 px-4 py-2 bg-[var(--card)] border border-[var(--line)] rounded-lg text-[var(--soft)] file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[var(--main)]/15 file:text-[var(--main)] hover:file:bg-[var(--main)]/25 focus:outline-none focus:ring-2 focus:ring-[var(--main)]"
                    />
                  </div>
                  <button
                    onClick={onClickVerification}
                    className="w-full bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold py-3 rounded-lg hover:from-amber-400 hover:to-amber-500 transition-all shadow-md shadow-amber-950/40"
                  >
                    Verify Document
                  </button>
                </div>
              </div>
            )}

            {/* Messages Tab */}
            {activeTab === 'messages' && (
              <div className="bg-[#18130e] border border-amber-900/30 rounded-xl shadow-xl overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-3 h-[600px]">
                  {/* Conversations List */}
                  <div className={`border-r border-amber-900/30 ${selectedConversation ? 'hidden md:block' : 'block'} md:col-span-1 bg-[#18130e]`}>
                    <div className="p-4 border-b border-amber-900/30">
                      <h2 className="text-lg font-semibold text-amber-100 mb-3">Messages</h2>
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-stone-500" />
                        <input
                          type="text"
                          placeholder="Search messages..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-4 py-2 bg-[#211a14] border border-amber-900/30 rounded-lg text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                    
                    <div className="overflow-y-auto h-[calc(100%-80px)]">
                      {conversationsLoading ? (
                        <div className="flex items-center justify-center p-8">
                          <div className="text-stone-400">Loading...</div>
                        </div>
                      ) : filteredConversations.length === 0 ? (
                        <div className="flex items-center justify-center p-8">
                          <div className="text-center text-stone-400">
                            <MessageSquare className="w-12 h-12 mx-auto mb-2 text-stone-600" />
                            <p className="text-stone-300">No messages yet</p>
                          </div>
                        </div>
                      ) : (
                        filteredConversations.map((conversation) => {
                          const otherUser = getOtherUser(conversation);
                          const unread = conversation.unreadCounts?.[(session.user as any)?.id || ''] || 0;
                          const isSelected = selectedConversation?._id === conversation._id;
                          
                          return (
                            <div
                              key={conversation._id}
                              onClick={() => setSelectedConversation(conversation)}
                              className={`p-4 border-b border-amber-900/20 cursor-pointer transition-colors ${
                                isSelected ? 'bg-amber-500/15 border-l-4 border-l-amber-500' : 'hover:bg-[#211a14]'
                              }`}
                            >
                              <div className="flex items-start space-x-3">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center text-amber-50 font-semibold flex-shrink-0 border border-amber-500/30">
                                  {otherUser?.name?.charAt(0) || 'U'}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start">
                                    <p className="font-medium text-amber-100 truncate">
                                      {otherUser?.name || 'Unknown User'}
                                    </p>
                                    {conversation.lastMessageAt && (
                                      <span className="text-xs text-stone-500 flex-shrink-0 ml-2">
                                        {formatMessageDate(conversation.lastMessageAt)}
                                      </span>
                                    )}
                                  </div>
                                  {conversation.listingId && (
                                    <p className="text-xs text-amber-400 truncate mt-0.5">
                                      Re: {conversation.listingId.title}
                                    </p>
                                  )}
                                  <p className="text-sm text-stone-400 truncate mt-0.5">
                                    {conversation.lastMessage || 'No messages yet'}
                                  </p>
                                </div>
                                {unread > 0 && (
                                  <div className="bg-amber-500 text-stone-950 font-bold text-xs min-w-5 h-5 rounded-full flex items-center justify-center px-1.5 flex-shrink-0">
                                    {unread}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Chat Area */}
                  <div className={`col-span-1 md:col-span-2 flex flex-col ${!selectedConversation ? 'hidden md:flex' : 'flex'} bg-[#0d0a08]`}>
                    {selectedConversation ? (
                      <>
                        {/* Chat Header */}
                        <div className="p-4 border-b border-amber-900/30 flex items-center space-x-3 bg-[#18130e]">
                          <button
                            onClick={() => setSelectedConversation(null)}
                            className="md:hidden p-2 text-stone-400 hover:text-amber-200"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                          </button>
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center text-amber-50 font-semibold border border-amber-500/30">
                            {getOtherUser(selectedConversation)?.name?.charAt(0) || 'U'}
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-amber-100">
                              {getOtherUser(selectedConversation)?.name || 'Unknown User'}
                            </p>
                            {selectedConversation.listingId && (
                              <p className="text-xs text-amber-400">
                                Regarding: {selectedConversation.listingId.title}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0d0a08]">
                          {messages.map((msg) => {
                            const isOwnMessage = msg.senderId.trim().toLowerCase() === String((session.user as any)?.id || '').trim().toLowerCase();
                            return (
                              <div
                                key={msg._id}
                                className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[70%] px-4 py-2 rounded-xl shadow-md ${
                                    isOwnMessage
                                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-medium'
                                      : 'bg-[#18130e] text-stone-100 border border-amber-900/30'
                                  }`}
                                >
                                  <p className="text-sm">{msg.text}</p>
                                  <p className={`text-xs mt-1 ${isOwnMessage ? 'text-stone-900/80 font-normal' : 'text-stone-400'}`}>
                                    {formatTime(msg.createdAt)}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                          <div ref={messagesEndRef} />
                        </div>

                        {/* Input Area */}
                        <div className="p-4 border-t border-amber-900/30 bg-[#18130e]">
                          <div className="flex space-x-2">
                            <input
                              type="text"
                              value={newMessage}
                              onChange={(e) => setNewMessage(e.target.value)}
                              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                              placeholder="Type a message..."
                              className="flex-1 px-4 py-2 bg-[#211a14] border border-amber-900/30 rounded-lg text-stone-100 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            <button
                              onClick={sendMessage}
                              disabled={!newMessage.trim()}
                              className="px-5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold rounded-lg hover:from-amber-400 hover:to-amber-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1 shadow-md shadow-amber-950/40"
                            >
                              <Send className="w-4 h-4" />
                              <span>Send</span>
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex items-center justify-center bg-[#0d0a08]">
                        <div className="text-center text-stone-400">
                          <MessageSquare className="w-16 h-16 mx-auto mb-4 text-stone-600" />
                          <p className="text-lg font-medium text-amber-100">Select a conversation</p>
                          <p className="text-sm mt-1 text-stone-400">Choose a message thread to start chatting</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Premium Tab */}
            {SHOW_PREMIUM && activeTab === 'premium' && (
              <div className="space-y-6">
                {/* Current Status */}
                <div className="bg-[#18130e] border border-amber-900/30 rounded-xl shadow-xl p-6">
                  <h2 className="text-xl font-semibold text-amber-100 mb-4">Premium Status</h2>
                  
                  {premiumStatus.isPremium ? (
                    <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-lg p-4">
                      <div className="flex items-start space-x-3">
                        <Check className="w-6 h-6 text-emerald-400 mt-0.5" />
                        <div>
                          <h3 className="font-semibold text-emerald-200">Premium Active</h3>
                          <p className="text-sm text-emerald-300/70 mt-1">
                            Your premium membership expires on {formatDate(premiumStatus.premiumExpiry)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-amber-950/20 border border-amber-800/30 rounded-lg p-4">
                      <div className="flex items-start space-x-3">
                        <AlertCircle className="w-6 h-6 text-amber-400 mt-0.5" />
                        <div>
                          <h3 className="font-semibold text-amber-200">Not a Premium Member</h3>
                          <p className="text-sm text-amber-200/60 mt-1">
                            Upgrade to unlock premium features and increase your visibility
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Premium Benefits */}
                <div className="bg-[#211a14] rounded-xl shadow-xl p-6 border border-amber-500/30">
                  <h2 className="text-xl font-semibold text-amber-100 mb-4 flex items-center">
                    <Crown className="w-6 h-6 text-amber-400 mr-2" />
                    Premium Benefits
                  </h2>
                  
                  <ul className="space-y-3">
                    <li className="flex items-start">
                      <Check className="w-5 h-5 text-amber-400 mr-2 mt-0.5" />
                      <span className="text-stone-300">Your phone number visible to all users</span>
                    </li>
                    <li className="flex items-start">
                      <Check className="w-5 h-5 text-amber-400 mr-2 mt-0.5" />
                      <span className="text-stone-300">Priority listing placement in search results</span>
                    </li>
                    <li className="flex items-start">
                      <Check className="w-5 h-5 text-amber-400 mr-2 mt-0.5" />
                      <span className="text-stone-300">Premium badge on your profile</span>
                    </li>
                    <li className="flex items-start">
                      <Check className="w-5 h-5 text-amber-400 mr-2 mt-0.5" />
                      <span className="text-stone-300">View contact details of other premium users</span>
                    </li>
                    <li className="flex items-start">
                      <Check className="w-5 h-5 text-amber-400 mr-2 mt-0.5" />
                      <span className="text-stone-300">Unlimited listings per month</span>
                    </li>
                  </ul>

                  {!premiumStatus.isPremium && (
                    <button
                      onClick={handleUpgradeToPremium}
                      disabled={loading}
                      className="mt-6 w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold py-3 rounded-lg hover:from-amber-400 hover:to-amber-500 transition-all disabled:opacity-50 shadow-md shadow-amber-950/40"
                    >
                      <Crown className="w-5 h-5" />
                      <span>{loading ? 'Upgrading...' : 'Upgrade to Premium - 500 ETB/month'}</span>
                    </button>
                  )}
                </div>

                {/* Phone Visibility Setting */}
                <div className="bg-[#18130e] border border-amber-900/30 rounded-xl shadow-xl p-6">
                  <h2 className="text-xl font-semibold text-amber-100 mb-4">Phone Visibility</h2>
                  
                  <div className="flex items-center justify-between p-4 bg-[#211a14] rounded-lg border border-amber-900/20">
                    <div>
                      <h3 className="font-medium text-amber-100">Show phone to non-premium users</h3>
                      <p className="text-sm text-stone-400 mt-1">
                        Allow users without premium to see your phone number
                      </p>
                    </div>
                    <button
                      onClick={handleTogglePhoneVisibility}
                      disabled={loading}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        premiumStatus.showPhoneToNonPremium ? 'bg-amber-500' : 'bg-stone-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-stone-950 transition-transform ${
                          premiumStatus.showPhoneToNonPremium ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  
                  {!premiumStatus.isPremium && !premiumStatus.showPhoneToNonPremium && (
                    <div className="mt-4 bg-amber-950/20 border border-amber-800/30 rounded-lg p-4">
                      <p className="text-sm text-amber-200/80">
                        <strong>Note:</strong> When disabled, only premium users can see your phone number. 
                        This may reduce the number of inquiries you receive.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Settings Tab */}
            {activeTab === 'settings' && (
              <div className="bg-[#18130e] border border-amber-900/30 rounded-xl shadow-xl p-6">
                <h2 className="text-xl font-semibold text-amber-100 mb-6">Account Settings</h2>
                
                <div className="space-y-6">
                  <div className="flex items-center justify-between p-4 bg-[#211a14] border border-amber-900/20 rounded-lg">
                    <div>
                      <h3 className="font-medium text-amber-100">Email Notifications</h3>
                      <p className="text-sm text-stone-400">Receive updates about your listings</p>
                    </div>
                    <button className="relative inline-flex h-6 w-11 items-center rounded-full bg-amber-500">
                      <span className="inline-block h-4 w-4 transform rounded-full bg-stone-950 translate-x-6" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#211a14] border border-amber-900/20 rounded-lg">
                    <div>
                      <h3 className="font-medium text-amber-100">SMS Notifications</h3>
                      <p className="text-sm text-stone-400">Get text messages for new inquiries</p>
                    </div>
                    <button className="relative inline-flex h-6 w-11 items-center rounded-full bg-stone-700">
                      <span className="inline-block h-4 w-4 transform rounded-full bg-stone-950 translate-x-1" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#211a14] border border-amber-900/20 rounded-lg">
                    <div>
                      <h3 className="font-medium text-amber-100">Two-Factor Authentication</h3>
                      <p className="text-sm text-stone-400">Add an extra layer of security</p>
                    </div>
                    <button className="px-4 py-2 border border-amber-900/40 bg-[#18130e] text-stone-300 rounded-lg text-sm font-medium hover:bg-[#282018] transition-colors">
                      Enable
                    </button>
                  </div>

                  <div className="border-t border-amber-900/30 pt-6">
                    <h3 className="font-semibold text-red-400 mb-4">Danger Zone</h3>
                    <div className="flex items-center justify-between p-4 bg-red-950/20 border border-red-900/40 rounded-lg">
                      <div>
                        <h4 className="font-medium text-red-300">Delete Account</h4>
                        <p className="text-sm text-red-400/70">Permanently delete your account and all data</p>
                      </div>
                      <Link href="/delete-account" className="px-4 py-2 bg-red-600 text-white font-semibold rounded-full text-sm hover:bg-red-700 transition-colors">Request deletion</Link>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4 text-sm">
                      <Link href="/privacy" className="text-amber-300 underline underline-offset-4">Privacy policy</Link>
                      <Link href="/delete-account" className="text-amber-300 underline underline-offset-4">Account deletion request</Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Statistics Tab */}
            {activeTab === 'stats' && (
              <div className="space-y-6">
                <div className="glass p-6">
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div>
                      <h2 className="text-xl font-semibold text-[var(--ink)]">Your Performance & Engagement</h2>
                      <p className="text-sm text-[var(--soft)] mt-1">
                        Track profile visits, top-selling items, and your most liked listings.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchUserStats}
                      disabled={statsLoading}
                      className="btn-secondary px-4 py-2 text-xs font-semibold"
                    >
                      {statsLoading ? 'Refreshing…' : 'Refresh'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)]/80 p-4">
                      <div className="flex items-center justify-between text-[var(--soft)] text-xs font-semibold uppercase tracking-wider">
                        <span>Profile Views</span>
                        <Eye className="w-4 h-4 text-[var(--main)]" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-[var(--ink)]">
                        {userStats?.profileViews ?? 0}
                      </p>
                      <p className="mt-1 text-xs text-[var(--soft)]">People who visited your profile</p>
                    </div>

                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)]/80 p-4">
                      <div className="flex items-center justify-between text-[var(--soft)] text-xs font-semibold uppercase tracking-wider">
                        <span>Listing Views</span>
                        <TrendingUp className="w-4 h-4 text-[var(--hi)]" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-[var(--ink)]">
                        {userStats?.totalListingViews ?? 0}
                      </p>
                      <p className="mt-1 text-xs text-[var(--soft)]">
                        Across {userStats?.totalListings ?? 0} listings · {userStats?.totalInquiries ?? 0} inquiries
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)]/80 p-4">
                      <div className="flex items-center justify-between text-[var(--soft)] text-xs font-semibold uppercase tracking-wider">
                        <span>Total Likes</span>
                        <Heart className="w-4 h-4 text-[var(--main)]" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-[var(--ink)]">
                        {userStats?.totalLikes ?? 0}
                      </p>
                      <p className="mt-1 text-xs text-[var(--soft)]">Hearts across all your items</p>
                    </div>

                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)]/80 p-4">
                      <div className="flex items-center justify-between text-[var(--soft)] text-xs font-semibold uppercase tracking-wider">
                        <span>Sold &amp; Rented</span>
                        <ShoppingBag className="w-4 h-4 text-[var(--hi)]" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-[var(--ink)]">
                        {(userStats?.soldCount ?? 0) + (userStats?.rentedCount ?? 0)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--soft)]">
                        {userStats?.soldCount ?? 0} sold · {userStats?.rentedCount ?? 0} rented · {userStats?.activeCount ?? 0} active
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Most Liked Items */}
                  <div className="glass p-6">
                    <h3 className="text-lg font-semibold text-[var(--ink)] mb-4 flex items-center gap-2">
                      <Heart className="w-4 h-4 text-[var(--main)]" />
                      Most Liked Items
                    </h3>
                    {!userStats || userStats.topLikedListings.length === 0 ? (
                      <p className="text-sm text-[var(--soft)]">No listings yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {userStats.topLikedListings.map((item, idx) => (
                          <div
                            key={item._id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)]/70 p-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[var(--ink)] truncate">
                                #{idx + 1} {item.title}
                              </p>
                              <p className="text-xs text-[var(--soft)] capitalize">
                                {item.category} · {item.views} views
                              </p>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--main)]/15 text-[var(--main)] text-xs font-bold">
                                <Heart className="w-3 h-3 fill-current" />
                                {item.likesCount}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Most Sold Categories & Items */}
                  <div className="glass p-6">
                    <h3 className="text-lg font-semibold text-[var(--ink)] mb-4 flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-[var(--hi)]" />
                      Top Selling Categories &amp; Items
                    </h3>
                    {!userStats || (userStats.topSoldCategories.length === 0 && userStats.soldItems.length === 0) ? (
                      <p className="text-sm text-[var(--soft)]">
                        No sold or rented items yet. Mark a listing as Sold or Rented in My Listings to see sales trends.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {userStats.topSoldCategories.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {userStats.topSoldCategories.map((cat) => (
                              <span
                                key={cat.category}
                                className="px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--main)]/12 text-[var(--ink)] text-xs font-semibold capitalize"
                              >
                                {cat.category}: {cat.total} ({cat.sold} sold, {cat.rented} rented)
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="space-y-2.5">
                          {userStats.soldItems.map((item) => (
                            <div
                              key={item._id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)]/70 p-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[var(--ink)] truncate">{item.title}</p>
                                <p className="text-xs text-[var(--soft)] capitalize">
                                  {item.category} · {item.price.toLocaleString()} ETB
                                </p>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-[var(--hi)]/20 text-[var(--hi)] text-xs font-bold uppercase">
                                {item.availability}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
              <div className="glass p-6">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--ink)]">Notifications</h2>
                    <p className="text-sm text-[var(--soft)] mt-1">
                      Recent buyer inquiries and unread messages.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchConversations()}
                    disabled={conversationsLoading}
                    className="btn-secondary px-4 py-2 text-xs font-semibold"
                  >
                    {conversationsLoading ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>

                {conversationsLoading ? (
                  <p className="text-sm text-[var(--soft)]">Loading notifications…</p>
                ) : conversations.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)]/60 p-8 text-center">
                    <Bell className="w-8 h-8 text-[var(--soft)] mx-auto mb-2" />
                    <p className="text-sm font-medium text-[var(--ink)]">No notifications yet</p>
                    <p className="text-xs text-[var(--soft)] mt-1">
                      New inquiries and messages on your listings will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {conversations.map((convo) => {
                      const otherUser = getOtherUser(convo);
                      const unreadCount = currentUserId ? convo.unreadCounts?.[currentUserId] || 0 : 0;
                      return (
                        <div
                          key={convo._id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border transition-colors ${
                            unreadCount > 0
                              ? 'border-[var(--main)]/50 bg-[var(--main)]/10'
                              : 'border-[var(--line)] bg-[var(--card)]/70'
                          }`}
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[var(--main)]/20 border border-[var(--main)]/35 flex items-center justify-center flex-shrink-0">
                              <Bell className="w-5 h-5 text-[var(--main)]" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-[var(--ink)] text-sm">
                                  {otherUser?.name || 'Marketplace User'}
                                  {convo.listingId?.title ? ` · ${convo.listingId.title}` : ''}
                                </p>
                                {unreadCount > 0 && (
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--main)] text-[var(--on)] text-[10px] font-bold">
                                    {unreadCount} new
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[var(--soft)] mt-1 truncate">
                                {convo.lastMessage || 'Started a conversation about your listing'}
                              </p>
                              {convo.lastMessageAt && (
                                <p className="text-xs text-[var(--soft)]/80 mt-1">
                                  {formatMessageDate(convo.lastMessageAt)}
                                </p>
                              )}
                            </div>
                          </div>

                          <Link
                            href={`/chat/${convo._id}`}
                            className="self-start sm:self-center px-4 py-2 rounded-full bg-[var(--main)] text-[var(--on)] text-xs font-semibold hover:brightness-110 transition-all whitespace-nowrap"
                          >
                            Open Chat
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
