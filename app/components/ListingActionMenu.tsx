"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import DeleteListing from "./DeleteListing";

export default function ListingActionMenu({
  id,
}: {
  id: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Link
        href={`/userlisting/${id}`}
        aria-label="Edit listing"
        title="Edit listing"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/25 bg-red-950/30 text-red-400 transition-colors hover:border-red-500/60 hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
      >
        <Pencil className="h-4 w-4" />
      </Link>
      <DeleteListing id={id} iconOnly />
    </div>
  );
}
