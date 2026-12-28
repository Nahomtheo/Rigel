import Searching from "@/app/components/Search";
import { getInitialListings } from "@/lib/initial-listings";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Search Ethiopian Listings | Rigel Market",
  description: "Search vehicles, rentals, homes, electronics, clothing and more for sale across Ethiopia. Filter listings by category and region.",
  alternates: { canonical: "/search" },
};

export default async function Search({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const { listings, totalPages } = await getInitialListings({ limit: 12, query: q });

  return (
    <Searching
      initialListings={listings}
      initialTotalPages={totalPages}
      initialQuery={q}
    />
  );
}
