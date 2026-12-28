"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";

export default function DeleteListing({
  id,
  iconOnly = false,
}: {
  id: string;
  iconOnly?: boolean;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleDelete = async () => {
    setIsDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/listing/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to delete listing. Please try again.");
        return;
      }
      setShowConfirm(false);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmationPopup =
    showConfirm && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed left-1/2 top-[calc(var(--page-top)_+_1rem)] z-[60] w-[calc(100%_-_2rem)] max-w-md -translate-x-1/2">
            <div
              className="relative max-h-[calc(100dvh_-_var(--page-top)_-_3rem_-_env(safe-area-inset-bottom))] touch-pan-y overflow-y-auto overscroll-contain rounded-2xl border border-neutral-800 bg-[#120f06] p-5 shadow-2xl shadow-black/50 sm:p-6"
              style={{ WebkitOverflowScrolling: "touch" }}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`delete-listing-title-${id}`}
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h3 id={`delete-listing-title-${id}`} className="text-lg font-semibold text-neutral-100">Delete Listing?</h3>
                  <p className="text-neutral-500 text-sm">This action cannot be undone.</p>
                </div>
              </div>

              <p className="text-neutral-400 mb-6">
                Are you sure you want to delete this listing? It will be permanently removed from the marketplace.
              </p>

              {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="px-4 py-2 text-neutral-300 font-medium rounded-lg hover:bg-[#C9A227]/10 hover:text-[#e0bd4c] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {isDeleting ? (
                    <>
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Deleting...
                    </>
                  ) : (
                    "Delete Listing"
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        onClick={() => {
          setError("");
          setShowConfirm(true);
        }}
        disabled={isDeleting}
        aria-label={iconOnly ? "Delete listing" : undefined}
        title={iconOnly ? "Delete listing" : undefined}
        className={iconOnly
          ? "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/25 bg-red-950/30 text-red-400 transition-colors hover:border-red-500/60 hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          : "flex w-full items-center gap-2 rounded-lg px-4 py-2 font-medium text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"}
      >
        {iconOnly ? (
          <Trash2 className="h-4 w-4" />
        ) : (
          <>
            <Trash2 className="h-4 w-4" />
            Delete
          </>
        )}
      </button>

      {confirmationPopup}
    </>
  );
}
