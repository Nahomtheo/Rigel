import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import Listing from '@/models/Listing';
import User from '@/models/User';

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const readPositiveInt = (value: string | null, fallback: number, maximum: number) => {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback;
};

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') || '').trim().slice(0, 80);
    const category = (searchParams.get('category') || '').trim().slice(0, 40);
    const subcategory = (searchParams.get('subcategory') || '').trim().slice(0, 40);
    const city = (searchParams.get('city') || '').trim().slice(0, 80);
    const region = (searchParams.get('region') || '').trim().slice(0, 80);
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const isElectric = searchParams.get('isElectric');
    const page = readPositiveInt(searchParams.get('page'), 1, 1_000);
    const limit = readPositiveInt(searchParams.get('limit'), 12, 24);
    const sort = searchParams.get('sort') || 'newest';
    const includeUnavailable = searchParams.get('includeUnavailable') === 'true';

    // Build query
    const filter: Record<string, unknown> = {};
    filter.status = 'approved';

    // Hide sold/rented listings unless explicitly requested.
    // Legacy documents have no `availability` field, so treat them as active.
    if (!includeUnavailable) {
      filter.$and = [
        { $or: [{ availability: 'active' }, { availability: { $exists: false } }] },
      ];
    }

    // Category filter
    if (category) {
      filter.category = category;
    }

    // Subcategory filter
    if (subcategory) {
      filter.subcategory = subcategory;
    }

    // Location filter (Ethiopian regions and cities)
    if (city) {
      filter['location.city'] = { $regex: escapeRegex(city), $options: 'i' };
    }
    if (region) {
      filter['location.region'] = { $regex: escapeRegex(region), $options: 'i' };
    }

    // Price filter
    if (minPrice || maxPrice) {
      const priceFilter: Record<string, number> = {};
      const min = minPrice === null ? undefined : Number(minPrice);
      const max = maxPrice === null ? undefined : Number(maxPrice);
      if ((min !== undefined && (!Number.isFinite(min) || min < 0)) || (max !== undefined && (!Number.isFinite(max) || max < 0))) {
        return NextResponse.json({ success: false, error: 'Invalid price filter' }, { status: 400 });
      }
      if (min !== undefined && max !== undefined && min > max) {
        return NextResponse.json({ success: false, error: 'Minimum price must not exceed maximum price' }, { status: 400 });
      }
      if (min !== undefined) priceFilter.$gte = min;
      if (max !== undefined) priceFilter.$lte = max;
      filter.price = priceFilter;
    }

    // Electric vehicle filter
    if (isElectric === 'true') {
      filter.isElectric = true;
    }

    let matchingOwnerIds: unknown[] = [];

    // Text search (Amharic and English support)
    if (query) {
      const searchRegex = new RegExp(escapeRegex(query), 'i');
      const matchingOwners = await User.find({ name: searchRegex })
        .select('_id')
        .limit(50)
        .lean();
      matchingOwnerIds = matchingOwners.map((owner) => owner._id);

      const searchConditions: Record<string, unknown>[] = [
        { title: searchRegex },
        { description: searchRegex },
        { 'location.city': searchRegex },
        { 'location.region': searchRegex },
        { 'location.subcity': searchRegex },
        { 'location.landmark': searchRegex },
        { searchKeywords: searchRegex },
        { owner: { $in: matchingOwnerIds } },
      ];
      
      // Special Ethiopian search terms
      const ethiopianTerms = {
        'መኪና': 'car',
        'ቤት': 'housing',
        'ሰፈር': 'rental',
        'ልብስ': 'clothes',
        'ኤሌክትሪክ': 'electric',
        'ሃይብሪድ': 'hybrid',
        'የጋብቻ': 'wedding',
        'የግንባታ': 'construction',
      };
      
      // Add translated terms to search
      for (const [amharic, english] of Object.entries(ethiopianTerms)) {
        if (query.includes(amharic)) {
          searchConditions.push({ category: new RegExp(english, 'i') });
          searchConditions.push({ searchKeywords: new RegExp(english, 'i') });
        }
      }
      filter.$or = searchConditions;
    }

    // Sorting - featured listings always come first
    let sortOption: Record<string, 1 | -1> = {
      isFeatured: -1,
      createdAt: -1,
    }; // Default: newest first
    switch (sort) {
      case 'price-low':
        sortOption = { isFeatured: -1, price: 1 };
        break;
      case 'price-high':
        sortOption = { isFeatured: -1, price: -1 };
        break;
      case 'oldest':
        sortOption = { isFeatured: -1, createdAt: 1 };
        break;
    }

    // Pagination
    const skip = (page - 1) * limit;

    const session = await getServerSession(authOptions);
    let currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId && session?.user?.email) {
      const currentUser = await User.findOne({ email: session.user.email }).select('_id').lean();
      currentUserId = currentUser?._id?.toString();
    } else if (currentUserId && !mongoose.Types.ObjectId.isValid(currentUserId)) {
      currentUserId = undefined;
    }

    const [rawListings, total] = await Promise.all([
      Listing.find(filter as never)
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
        .select('title price pricePeriod discountedPrice category subcategory isElectric isFeatured availability location images createdAt views likesCount likedBy owner')
        .populate('owner', 'name brandName isPremium profileImage')
        .lean(),
      Listing.countDocuments(filter as never),
    ]);

    const listings = rawListings.map((item) => {
      const { likedBy, ...rest } = item as typeof item & { likedBy?: { toString(): string }[] };
      const isLiked = Boolean(
        currentUserId && Array.isArray(likedBy) && likedBy.some((id) => id.toString() === currentUserId)
      );
      return { ...rest, isLiked };
    });

    return NextResponse.json({
      success: true,
      data: {
        listings,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    }, {
      headers: {
        'Cache-Control': currentUserId
          ? 'private, no-store'
          : 'public, s-maxage=15, stale-while-revalidate=45',
      },
    });
  } catch (error) {
  console.error("Search error:", error);

  return NextResponse.json(
    {
      success:false,
      error: "Search is temporarily unavailable"
    },
    {status:500}
  );
}
}
