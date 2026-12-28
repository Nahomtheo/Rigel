import { notFound } from "next/navigation";
import PublicProfile from "@/app/components/PublicProfile";

const SITE_URL = process.env.NEXTAUTH_URL || "https://rigelcars.com";

async function getProfile(id: string, countView = true) {
  const suffix = countView ? "" : "?countView=0";
  try {
    const res = await fetch(`${SITE_URL}/api/user/${id}${suffix}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error("Failed to load profile:", error);
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getProfile(id, false);

  if (!data?.success) {
    return {
      title: "Seller not found | Rigel Market",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${data.data.user.name} | Rigel Market`,
    description: `View ${data.data.user.name}'s profile and their ${data.data.listings.length} listing(s) on Rigel Market`,
    alternates: { canonical: `/user/${id}` },
    openGraph: {
      title: data.data.user.name,
      description: "View this seller's profile and listings on Rigel Market",
      url: `https://rigelcars.com/user/${id}`,
      images: data.data.user.profileImage ? [data.data.user.profileImage] : [],
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getProfile(id);

  if (!data?.success) notFound();

  return <PublicProfile user={data.data.user} listings={data.data.listings} />;
}
