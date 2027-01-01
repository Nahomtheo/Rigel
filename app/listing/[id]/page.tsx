import { notFound } from "next/navigation";
import ListingDetailPage from "./Client";
import { connectDB } from "@/lib/db";
import Rating from "@/models/Rating";

const SITE_URL = process.env.NEXTAUTH_URL || "https://rigelcars.com";

async function getListing(id: string, countView = true) {
  const suffix = countView ? "" : "?countView=0";
  try {
    const res = await fetch(`${SITE_URL}/api/listings/${id}${suffix}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data ?? null;
  } catch (error) {
    console.error("Failed to load listing:", error);
    return null;
  }
}

async function getListingRatings(listingId: string) {
  try {
    await connectDB();
    const ratings = await Rating.find({ listing: listingId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("user", "name")
      .lean();

    return ratings.map((rating) => ({
      rating: Number(rating.rating ?? 0),
      comment: typeof rating.comment === "string" ? rating.comment : "",
      authorName:
        (rating.user as unknown as { name?: string } | null)?.name?.trim() ||
        "Anonymous",
      datePublished: rating.createdAt
        ? new Date(rating.createdAt as Date | string).toISOString()
        : undefined,
    }));
  } catch (error) {
    console.error("Failed to load listing ratings for structured data:", error);
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listingId = id.split("-").pop();

  if (!listingId) {
    return {
      title: "Listing not found | Rigel Market",
      robots: { index: false, follow: false },
    };
  }

  const listing = await getListing(listingId, false);

  if (!listing) {
    return {
      title: "Listing not found | Rigel Market",
      description: "This listing does not exist.",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${listing.title} | Rigel Market`,
    description:
      listing.description?.slice(0, 160) ||
      `View ${listing.title} on Rigel Market, an Ethiopian marketplace.`,

    alternates: { canonical: `/listing/${id}` },

    openGraph: {
      url: `https://rigelcars.com/listing/${id}`,
      title: listing.title,
      description: listing.description,
      images: listing.images?.length ? [listing.images[0]] : [],
    },

    twitter: {
      card: "summary_large_image",
      title: listing.title,
      description: listing.description,
      images: listing.images?.length ? [listing.images[0]] : [],
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listingId = id.split("-").pop();

  if (!listingId) notFound();

  const listing = await getListing(listingId);

  if (!listing) notFound();

  const imageUrls = Array.isArray(listing.images)
    ? listing.images
        .map((image: { url?: string } | string) =>
          typeof image === "string" ? image : image?.url
        )
        .filter((url: unknown): url is string => typeof url === "string" && url.length > 0)
    : [];

  const regularPrice = Number(listing.price);
  const discountedPrice = Number(listing.discountedPrice);
  const hasValidDiscount =
    Number.isFinite(discountedPrice) &&
    discountedPrice > 0 &&
    Number.isFinite(regularPrice) &&
    discountedPrice < regularPrice;
  const offerPrice = hasValidDiscount ? discountedPrice : regularPrice;
  const locationName = [listing.location?.city, listing.location?.region, "Ethiopia"]
    .filter((part: unknown): part is string => typeof part === "string" && part.trim().length > 0)
    .join(", ");

  const ratingCount = Number(listing.ratingCount ?? 0);
  const averageRating = Number(listing.averageRating ?? 0);
  const hasAggregateRating =
    Number.isFinite(ratingCount) &&
    ratingCount > 0 &&
    Number.isFinite(averageRating) &&
    averageRating > 0;

  const ratings = hasAggregateRating ? await getListingRatings(listingId) : [];
  const reviewSchema = ratings
    .filter((rating) => rating.rating >= 1 && rating.rating <= 5)
    .map((rating) => ({
      "@type": "Review",
      author: { "@type": "Person", name: rating.authorName },
      ...(rating.datePublished ? { datePublished: rating.datePublished } : {}),
      reviewRating: {
        "@type": "Rating",
        ratingValue: rating.rating,
        bestRating: 5,
        worstRating: 1,
      },
      ...(rating.comment ? { reviewBody: rating.comment } : {}),
      itemReviewed: { "@type": "Product", name: listing.title, url: `https://rigelcars.com/listing/${id}` },
    }));

  const listingSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    ...(listing.description ? { description: listing.description } : {}),
    url: `https://rigelcars.com/listing/${id}`,
    category: [listing.category, listing.subcategory].filter(Boolean).join(" / ") || undefined,
    ...(imageUrls.length ? { image: imageUrls } : {}),
    offers: {
      "@type": "Offer",
      url: `https://rigelcars.com/listing/${id}`,
      ...(Number.isFinite(offerPrice) ? { price: offerPrice } : {}),
      priceCurrency: "ETB",
      ...(hasValidDiscount && Number.isFinite(regularPrice)
        ? {
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: regularPrice,
              priceCurrency: "ETB",
            },
          }
        : {}),
      availability:
        listing.availability === "sold"
          ? "https://schema.org/SoldOut"
          : listing.availability === "rented"
            ? "https://schema.org/OutOfStock"
            : "https://schema.org/InStock",
      itemCondition: "https://schema.org/UsedCondition",
      availableAtOrFrom: locationName
        ? { "@type": "Place", name: locationName }
        : { "@type": "Country", name: "Ethiopia" },
    },
    ...(hasAggregateRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: averageRating,
            reviewCount: ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(reviewSchema.length ? { review: reviewSchema } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(listingSchema).replace(/</g, "\\u003c"),
        }}
      />
      <ListingDetailPage listings={listing} />
    </>
  );
}
