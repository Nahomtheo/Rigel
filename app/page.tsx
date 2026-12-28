import type { Metadata } from "next";
import HomeContent from "./components/HomeContent";
import { getInitialListings } from "@/lib/initial-listings";

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const { listings, totalPages } = await getInitialListings({ limit: 13 });

  return (
    <HomeContent initialListings={listings} initialTotalPages={totalPages} />
  );
}
