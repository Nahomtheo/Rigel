import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { slugify } from '@/lib/slugify';
import { categoryConfig } from '@/lib/listingCategories';
import Listing from '@/models/Listing';

type ListingImageInput = {
  url?: unknown;
  publicId?: unknown;
  public_id?: unknown;
  publicid?: unknown;
};

const getImagePublicId = (image: ListingImageInput) =>
  image.publicId ?? image.public_id ?? image.publicid;

const isAllowedImageUrl = (value: unknown) => {
  if (typeof value !== 'string') return false;

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    if (url.hostname === 'res.cloudinary.com') return true;

    const r2PublicUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
    if (!r2PublicUrl) return false;

    const baseUrl = new URL(r2PublicUrl);
    if (baseUrl.protocol !== 'https:' || url.origin !== baseUrl.origin) return false;

    const basePath = baseUrl.pathname.replace(/\/+$/, '');
    return !basePath || url.pathname === basePath || url.pathname.startsWith(`${basePath}/`);
  } catch {
    return false;
  }
};

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const body = await request.json();
    const {
      title,
      description,
      price,
      pricePeriod,
      discountedPrice,
      category,
      subcategory,
      isElectric,
      location,
      images,
      searchKeywords,
    } = body;
    let fieldError: string | null = null;
    if (typeof title !== 'string' || title.trim().length <= 3 || title.length > 120) fieldError = 'Title must contain more than 3 characters and be 120 characters or fewer';
    else if (typeof description !== 'string' || description.trim().length < 5 || description.length > 5000) fieldError = 'Description must be between 5 and 5,000 characters';
    else if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) fieldError = 'Enter a price greater than 0';
    else if (discountedPrice != null && (typeof discountedPrice !== 'number' || !Number.isFinite(discountedPrice) || discountedPrice <= 0 || discountedPrice >= price)) fieldError = 'Discounted price must be greater than 0 and lower than the regular price';
    else if (typeof category !== 'string' || !Object.prototype.hasOwnProperty.call(categoryConfig, category)) fieldError = 'Choose a valid category';
    else if (subcategory && !categoryConfig[category as keyof typeof categoryConfig].subcategories.some((option) => option.value === subcategory)) fieldError = 'Choose a valid subcategory';
    else if (pricePeriod !== undefined && (typeof pricePeriod !== 'string' || !['sale', 'day', 'week', 'month', 'night', 'event'].includes(pricePeriod))) fieldError = 'Choose a valid rate period';
    else if (category === 'rental' && !['day', 'week', 'month', 'night', 'event'].includes(pricePeriod)) fieldError = 'Choose a valid rental rate period';
    else if (!location || typeof location.city !== 'string' || !location.city.trim() || typeof location.region !== 'string' || !location.region.trim()) fieldError = 'Choose a region and city';
    else if (!Array.isArray(images) || images.length < 1 || images.length > 8) fieldError = 'Upload between 1 and 8 images';
    if (fieldError) {
      return NextResponse.json(
        { success: false, error: fieldError },
        { status: 400 }
      );
    }
    const validImages = images.every((image: ListingImageInput | null) => {
      const publicId = image ? getImagePublicId(image) : undefined;
      return Boolean(image &&
        isAllowedImageUrl(image.url) &&
        (publicId == null || (typeof publicId === 'string' && publicId.length <= 200)));
    });
    if (!validImages) return NextResponse.json({ success: false, error: 'Invalid listing images' }, { status: 400 });

    // Get user from database to get the user ID
    const User = (await import('@/models/User')).default;
    const user = await User.findOne({ email: session.user.email }).select('_id isVerified');
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }
    if (!user.isVerified) {
      return NextResponse.json({ success: false, error: 'You must be verified to post listings' }, { status: 403 });
    }

    // Create listing
    const listing = await Listing.create({
      title: title.trim(),
      slug: `${slugify(title)}-${Date.now()}`,
      description: description.trim(),
      price,
      pricePeriod: category === 'rental' ? pricePeriod : 'sale',
      discountedPrice: discountedPrice ?? null,
      category,
      subcategory: subcategory || undefined,
      isElectric: isElectric === true,
      location: {
        city: location.city,
        region: location.region,
        subcity: location.subcity,
        woreda: location.woreda,
        landmark: location.landmark,
        country: 'Ethiopia',
        lat: location.lat ?? null,
        lng: location.lng ?? null,
      },
      images: images.map((image: ListingImageInput) => ({
        url: image.url,
        publicId: getImagePublicId(image),
      })),
      owner: user._id,
      searchKeywords: Array.isArray(searchKeywords) ? searchKeywords.filter((word: unknown) => typeof word === 'string').slice(0, 30) : [],
      isFeatured: false,
    });

    return NextResponse.json({
      success: true,
      data: listing,
    });
  } catch (error) {
    console.error('Create listing error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create listing' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    
    const { searchParams } = new URL(request.url);
    const requestedLimit = Number(searchParams.get('limit') || '10');
    const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 24) : 10;
    const category = searchParams.get('category');
    
    const filter: Record<string, unknown> = {
      status: 'approved',
      $or: [{ availability: "active" }, { availability: { $exists: false } }],
    };
    if (category) {
      filter.category = category;
    }

    const listings = await Listing.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('title price pricePeriod discountedPrice category subcategory isElectric isFeatured availability location images createdAt views owner')
      .populate('owner', 'name brandName isPremium profileImage')
      .lean();

    return NextResponse.json({
      success: true,
      data: listings,
    });
  } catch (error) {
    console.error('Get listings error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch listings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const body = await request.json();
    const {
      id,
      title,
      description,
      price,
      discountedPrice,
      category,
      subcategory,
      isElectric,
      location,
      images,
      searchKeywords,
    } = body;
    let fieldError: string | null = null;
    if (typeof title !== 'string' || title.trim().length <= 3 || title.length > 120) fieldError = 'Title must contain more than 3 characters and be 120 characters or fewer';
    else if (typeof description !== 'string' || description.trim().length < 5 || description.length > 5000) fieldError = 'Description must be between 5 and 5,000 characters';
    else if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) fieldError = 'Enter a price greater than 0';
    else if (discountedPrice != null && (typeof discountedPrice !== 'number' || !Number.isFinite(discountedPrice) || discountedPrice <= 0 || discountedPrice >= price)) fieldError = 'Discounted price must be greater than 0 and lower than the regular price';
    else if (typeof category !== 'string' || !Object.prototype.hasOwnProperty.call(categoryConfig, category)) fieldError = 'Choose a valid category';
    else if (subcategory && !categoryConfig[category as keyof typeof categoryConfig].subcategories.some((option) => option.value === subcategory)) fieldError = 'Choose a valid subcategory';
    else if (!location || typeof location.city !== 'string' || !location.city.trim() || typeof location.region !== 'string' || !location.region.trim()) fieldError = 'Choose a region and city';
    else if (!Array.isArray(images) || images.length > 10) fieldError = 'Upload at most 10 images';
    if (fieldError) {
      return NextResponse.json(
        { success: false, error: fieldError },
        { status: 400 }
      );
    }
    const validImages = images.every((image: ListingImageInput | null) => {
      const publicId = image ? getImagePublicId(image) : undefined;
      return Boolean(image &&
        isAllowedImageUrl(image.url) &&
        (publicId == null || (typeof publicId === 'string' && publicId.length <= 200)));
    });
    if (!validImages) return NextResponse.json({ success: false, error: 'Invalid listing images' }, { status: 400 });
  

  

    // Get user from database to get the user ID
    const User = (await import('@/models/User')).default;
    const user = await User.findOne({ email: session.user.email });
    const listing = await Listing.findById(id);
    if (!listing) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    const isAdmin = (session.user as { role?: string }).role === 'admin';
    if (!listing.owner.equals(user._id) && !isAdmin) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    // Update only fields owned by the listing schema after the ownership check.
    const Updatelisting = await Listing.findByIdAndUpdate(id, {
      title: title.trim(),
      description: description.trim(),
      price,
      discountedPrice: discountedPrice ?? null,
      category,
      subcategory: subcategory || undefined,
      isElectric: isElectric === true,
      location: {
        city: location.city,
        region: location.region,
        subcity: location.subcity,
        woreda: location.woreda,
        landmark: location.landmark,
        country: 'Ethiopia',
        lat: location.lat ?? null,
        lng: location.lng ?? null,
      },
      images: images.map((image: ListingImageInput) => ({
        url: image.url,
        publicId: getImagePublicId(image),
      })),
      searchKeywords: Array.isArray(searchKeywords) ? searchKeywords.filter((word: unknown) => typeof word === 'string').slice(0, 30) : [],
    }, { new: true, runValidators: true });

    if (!Updatelisting) {
      return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: Updatelisting,
    });
  } catch (error) {
    console.error('Update listing error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update listing' },
      { status: 500 }
    );
  }
}
