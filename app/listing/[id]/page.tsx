import ListingDetailPage from "./Client";

// 🔥 Fetch function (server-only) yes
async function getListing(id: string, countView = true) {
  const suffix = countView ? "" : "?countView=0";
  const res = await fetch(
    `${process.env.NEXTAUTH_URL}/api/listings/${id}${suffix}`,
    {
      cache: "no-store",
    }
  );

  const data = await res.json();
  return data.data;
}

// ✅ SEO METADATA (runs on server before page loads)
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const list = await params
  const ids=list.id.split('-').pop();

  if (!ids) {
    return {
      title: 'Listing not found',
    };
  }

  const listing = await getListing(ids, false);

  if (!listing) {
    return {
      title: "Listing not found | Rigel Cars",
      description: "This listing does not exist.",
    };
  }

  return {
    title: `${listing.title} | Rigel Cars`,
    description:
      listing.description?.slice(0, 160) ||
      "View this car listing on Rigel Cars",

    alternates: { canonical: `/listing/${list.id}` },

    openGraph: {
      url: `https://rigelcars.com/listing/${list.id}`,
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

// ✅ PAGE (server component)
export default async function Page({
  params,
}: {
  params:Promise< { id: string }>;
}) {
     const list = await params
  const ids=list.id.split('-').pop();

  if (!ids) {
    return (<div> listing not found</div>)
  }

  const listing = await getListing(ids);

  if (!listing) {
    return (
      <div className="p-10 text-center">
        Listing not found
      </div>
    );
  }

  const listingSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    description: listing.description,
    category: [listing.category, listing.subcategory].filter(Boolean).join(" / "),
    image: listing.images?.map((image: { url?: string }) => image.url).filter(Boolean),
    offers: {
      "@type": "Offer",
      url: `https://rigelcars.com/listing/${list.id}`,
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(listingSchema) }} />
      <ListingDetailPage listings={listing} />
    </>
  );
}
