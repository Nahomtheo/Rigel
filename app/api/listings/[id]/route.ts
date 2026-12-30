import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import cloudinary from '@/lib/cloudinary';
import { deleteR2Images } from '@/lib/delete-r2';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import Listing from '@/models/Listing';
import User from '@/models/User';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const listingid=await params
    if (!mongoose.Types.ObjectId.isValid(listingid.id)) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }
    
    const listing = await Listing.findById(listingid.id).lean();

    if (!listing) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }

    if (listing.status !== 'approved') {
      const session = await getServerSession(authOptions);
      const user = session?.user?.email ? await User.findOne({ email: session.user.email }).select('_id') : null;
      const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'admin';
      if (!user || (!listing.owner.equals(user._id) && !isAdmin)) {
        return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
      }
    }

    const owner = await User.findById(listing.owner).select('name brandName phone isPremium profileImage showPhoneToNonPremium').lean();
    if (request.nextUrl.searchParams.get('countView') !== '0') {
      await Listing.updateOne({ _id: listingid.id }, {
        $inc: { views: 1 },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        ...listing,
        owner: owner ? {
          _id: owner._id,
          name: owner.brandName?.trim() || owner.name,
          isPremium: owner.isPremium,
          profileImage: owner.profileImage,
          showPhoneToNonPremium: owner.showPhoneToNonPremium,
          phone: owner.isPremium || owner.showPhoneToNonPremium ? owner.phone : undefined,
        } : null,
      },
    });
  } catch (error) {
    console.error('Error fetching listing:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch listing' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();
    const listingid=await params
    if (!mongoose.Types.ObjectId.isValid(listingid.id)) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }
    
    const listing = await Listing.findById(listingid.id).lean();

    if (!listing) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }
    const owner = await User.findById(listing.owner).select('email').lean();

    if (owner?.email !== session.user.email && (session.user as { role?: string }).role !== "admin") {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }
     for (const image of listing.images) {
      if (image.publicId) {
        await cloudinary.uploader.destroy(image.publicId);
      }
    }
     await deleteR2Images(listing.images || []);

    // Increment view count
    await Listing.findByIdAndDelete(listingid.id);

    return NextResponse.json({message: 'Listing deleted successfully'});
  } catch (error) {
    console.error('Error fetching listing:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch listing' },
      { status: 500 }
    );
  }
}
