'use client';
import { useState } from 'react';
import ListingSlider from './Listingslider';
import {
  MapPin, Heart, Zap, Car, Calendar, Home, Shirt, Star, User, Sparkles,
  Smartphone, CookingPot, Footprints, Armchair, Gem, Watch, Luggage,
  Dumbbell, Gamepad2, BookOpen, Wrench, HeartPulse, Package,
} from 'lucide-react';
import { motion } from 'framer-motion';
import Image from 'next/image';

interface ListingCardProps {
  id: string;
  title: string;
  price: number;
  pricePeriod?: string;
  discountedPrice?: number | null;
  category: string;
  subcategory?: string;
  isElectric?: boolean;
  isFeatured?: boolean;
  availability?: 'active' | 'sold' | 'rented';
  location: {
    city: string;
    region: string;
    subcity?: string;
  };
  images: Array<string | { url?: string; publicId?: string }>;
  viewMode?: 'grid' | 'list';
  createdAt: string;
  ownerName?: string;
  ownerImage?: string | null;
  initialLiked?: boolean;
  initialLikesCount?: number;
}

const categoryIcons = {
  car: Car,
  rental: Calendar,
  housing: Home,
  clothes: Shirt,
  cosmetics: Sparkles,
  electronics: Smartphone,
  household: CookingPot,
  shoes: Footprints,
  perfumes: Sparkles,
  furniture: Armchair,
  jewelry: Gem,
  accessories: Watch,
  bags: Luggage,
  sports: Dumbbell,
  toys: Gamepad2,
  books: BookOpen,
  tools: Wrench,
  beauty: Sparkles,
  health: HeartPulse,
  other: Package,
};

const childVariants = {
  hidden: { opacity: 0, y: 15 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 100, damping: 15 },
  },
};

export default function ListingCard({
  id,
  title,
  price,
  pricePeriod,
  discountedPrice,
  category,
  subcategory,
  isElectric,
  isFeatured,
  availability,
  location,
  images,
  viewMode = 'grid',
  createdAt,
  ownerName,
  ownerImage,
  initialLiked = false,
  initialLikesCount = 0,
}: ListingCardProps) {
  const [isLiked, setIsLiked] = useState(initialLiked);
  const [likesCount, setLikesCount] = useState(initialLikesCount);
  const [likePending, setLikePending] = useState(false);

  const handleToggleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (likePending) return;

    const nextLiked = !isLiked;
    const prevCount = likesCount;
    setIsLiked(nextLiked);
    setLikesCount(Math.max(0, prevCount + (nextLiked ? 1 : -1)));
    setLikePending(true);
    try {
      const res = await fetch(`/api/listings/${id}/like`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setIsLiked(!nextLiked);
        setLikesCount(prevCount);
      } else {
        setIsLiked(Boolean(data.data?.liked));
        if (typeof data.data?.likesCount === 'number') {
          setLikesCount(data.data.likesCount);
        }
      }
    } catch {
      setIsLiked(!nextLiked);
      setLikesCount(prevCount);
    } finally {
      setLikePending(false);
    }
  };
  const CategoryIcon = categoryIcons[category as keyof typeof categoryIcons] || Home;
  const hasDiscount = typeof discountedPrice === 'number' && discountedPrice > 0 && discountedPrice < price;

  const isListView = viewMode === 'list';
  const isUnavailable = availability === 'sold' || availability === 'rented';
  const unavailableLabel = availability === 'sold' ? 'Sold · ተርዟል' : 'Rented · ተከራይቷል';

  const getLocationString = () => {
    const parts = [];
    if (location.subcity) parts.push(location.subcity);
    if (location.city) parts.push(location.city);
    return parts.join(', ') || location.region || 'Ethiopia';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div 
      className={`flex w-full justify-start items-stretch leading-none group transition-all duration-300 ${
        isListView ? 'flex-col sm:flex-row h-auto sm:h-48' : 'flex-col h-full'
      }`}
    >
      {/* Image / Slider Container */}
      <div 
      
        className={`relative overflow-hidden flex-shrink-0 bg-black transition-all duration-300 ${
          isListView 
            ? 'aspect-[4/3] w-full sm:w-64 sm:aspect-auto sm:h-full rounded-t-xl sm:rounded-tr-none sm:rounded-l-xl' 
            : 'aspect-[4/3] w-full rounded-t-xl'
        }`}
      >
        <div className="absolute inset-0 w-full h-full" >
          <ListingSlider
            images={images}
            sizes={isListView ? "(max-width: 640px) 100vw, 256px" : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 33vw, 25vw"}
            priority={Boolean(isFeatured)}
          />
        </div>
        
        <div className="absolute top-3 left-3 right-3 flex justify-between items-start z-30 leading-normal">
          <div className="flex items-center space-x-1.5">
            {isFeatured && (
              <span className="bg-[var(--card)]/90 text-[var(--ink)] border border-[var(--line)] px-2 py-1 rounded-full text-xs font-bold flex items-center shadow-lg backdrop-blur-md">
                <Star className="w-3 h-3 mr-0.5 fill-current text-[var(--main)]" />
                Featured
              </span>
            )}
            <span
              role="img"
              aria-label={`${category} category`}
              title={category}
              className="bg-[var(--card)]/90 text-[var(--ink)] border border-[var(--line)] p-1.5 rounded-full flex items-center shadow-lg backdrop-blur-md"
            >
              <CategoryIcon aria-hidden="true" className="w-3.5 h-3.5" />
            </span>
            {isElectric && (
              <span
                role="img"
                aria-label="Electric"
                title="Electric"
                className="bg-[var(--card)]/90 text-[var(--ink)] border border-[var(--line)] p-1.5 rounded-full flex items-center shadow-lg backdrop-blur-md"
              >
                <Zap aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
              </span>
            )}
          </div>

          <button
            onClick={handleToggleLike}
            disabled={likePending}
            className="px-2.5 py-1.5 bg-[var(--card)]/90 border border-[var(--line)] rounded-full hover:scale-105 active:scale-95 transition-all shadow-md inline-flex items-center gap-1"
            aria-label={isLiked ? 'Unlike listing' : 'Like listing'}
          >
            <Heart
              className={`w-3.5 h-3.5 transition-colors ${
                isLiked ? 'fill-red-500 text-red-500' : 'text-[var(--soft)]'
              }`}
            />
            <span className="text-[11px] font-semibold text-[var(--ink)] tabular-nums">
              {likesCount}
            </span>
          </button>
        </div>

        {isUnavailable && (
          <div className="absolute inset-0 z-20 bg-black/55 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
            <span
              className={`px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-widest border-2 shadow-2xl ${
                'bg-[var(--card)]/95 border-[var(--line)] text-[var(--ink)]'
              }`}
            >
              {unavailableLabel}
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
      </div>

      {/* Content Side */}
      <div 
        className={`p-5 flex flex-col flex-grow bg-[var(--card)] backdrop-blur-md justify-between leading-normal mt-0 border-t-0 border-l-0 ${
          isListView ? 'rounded-b-xl sm:rounded-bl-none sm:rounded-r-xl' : 'rounded-b-xl'
        }`}
      >
        <motion.div variants={childVariants} className="mb-2">
          <div className="flex items-start justify-between gap-4">
            <h3 className="font-bold text-[var(--ink)] line-clamp-2 group-hover:text-[var(--main)] transition-colors text-base md:text-lg tracking-tight flex-1">
              {title}
            </h3>
            {subcategory && (
              <span className="text-[10px] font-bold text-[var(--hi)] uppercase tracking-wider bg-[var(--main)]/10 px-1.5 py-0.5 rounded whitespace-nowrap self-start mt-1">
                {subcategory.replace("_", " ")}
              </span>
            )}
          </div>
        </motion.div>

        <div className="mt-auto space-y-3.5">
          <motion.div variants={childVariants} className="flex items-baseline justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-2 text-xl md:text-2xl font-black tracking-tight">
              {hasDiscount && <span className="text-sm font-semibold text-[var(--soft)] line-through">{price.toLocaleString()} ETB</span>}
              <span className="text-[var(--hi)]">{(hasDiscount ? discountedPrice : price)?.toLocaleString()} <span className="text-[10px] font-bold text-[var(--soft)] uppercase tracking-wider">ETB{category === 'rental' ? ` / ${pricePeriod || 'period not set'}` : ''}</span></span>
            </div>
            <span className="whitespace-nowrap text-[11px] font-medium text-[var(--soft)]">{formatDate(createdAt)}</span>
          </motion.div>

          <motion.div variants={childVariants} className="pt-2 border-t border-[var(--line)] flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center text-xs font-medium text-[var(--soft)]">
              <MapPin className="w-3.5 h-3.5 mr-1 text-[var(--soft)] flex-shrink-0" />
              <span className="truncate">{getLocationString()}</span>
            </div>
            <div className="flex min-w-0 max-w-[55%] items-center gap-1.5 text-[11px] font-semibold text-[var(--ink)]" title={ownerName || 'Unknown seller'}>
              <span className="relative h-6 w-6 flex-shrink-0 overflow-hidden rounded-full bg-[var(--main)]/15 ring-1 ring-[var(--line)]">
                {ownerImage ? <Image src={ownerImage} alt="" fill sizes="24px" className="object-cover" /> : <User className="m-1 h-4 w-4 text-[var(--main)]" />}
              </span>
              <span className="truncate">{ownerName || 'Unknown seller'}</span>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
