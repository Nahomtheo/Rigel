"use client";

import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import DeleteListing from "./DeleteListing";

export default function ListingActionMenu({
  id,
  ownerId,
}: {
  id: string;
  ownerId: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Link
        href={`/userlisting/${id}`}
        aria-label="Edit listing"
        title="Edit listing"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C9A227]/30 bg-[#1a1506]/70 text-[#e0bd4c] transition-colors hover:border-[#C9A227] hover:bg-[#C9A227] hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
      >
        <Pencil className="h-4 w-4" />
      </Link>
      <DeleteListing id={id} ownerId={ownerId} iconOnly />
    </div>
  );
}
