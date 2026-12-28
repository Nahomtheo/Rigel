import { notFound } from "next/navigation";
import ListingDetailPage from "./Client";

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

  const imageUrls = listing.images
    ?.map((image: { url?: string } | string) =>
      typeof image === "string" ? image : image?.url
    )
    .filter(Boolean);

  const listingSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    description: listing.description,
    url: `https://rigelcars.com/listing/${id}`,
    category: [listing.category, listing.subcategory].filter(Boolean).join(" / "),
    image: imageUrls?.length ? imageUrls : undefined,
    offers: {
      "@type": "Offer",
      url: `https://rigelcars.com/listing/${id}`,
      price: listing.discountedPrice && listing.discountedPrice < listing.price ? listing.discountedPrice : listing.price,
      priceCurrency: "ETB",
      ...(listing.discountedPrice && listing.discountedPrice < listing.price ? {
        priceSpecification: {
          "@type": "PriceSpecification",
          price: listing.price,
          priceCurrency: "ETB",
        },
      } : {}),
      availability: listing.availability === "sold"
        ? "https://schema.org/SoldOut"
        : listing.availability === "rented"
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock",
      itemCondition: "https://schema.org/UsedCondition",
      availableAtOrFrom: listing.location?.city || listing.location?.region
        ? { "@type": "Place", name: [listing.location?.city, listing.location?.region, "Ethiopia"].filter(Boolean).join(", ") }
        : { "@type": "Country", name: "Ethiopia" },
    },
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
