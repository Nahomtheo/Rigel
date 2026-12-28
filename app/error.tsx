"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

function isConnectionError(error: Error | undefined): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = `${error?.name || ""} ${error?.message || ""}`;
  return /network|failed to fetch|fetch failed|load failed|timeout|offline|internet|ECONN|ENOTFOUND|UND_ERR/i.test(
    msg
  );
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled error (app/error.tsx):", error);
  }, [error]);

  const router = useRouter();
  const offline = isConnectionError(error);

  if (offline) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)] px-4 pt-[var(--page-top)]">
        <div className="glass max-w-md w-full p-8 text-center">
          <h1 className="text-2xl font-bold text-[var(--ink)] mb-3">
            Connect to the Internet
          </h1>
          <p className="text-[var(--soft)] text-sm mb-6">
            Please check your internet connection and try again.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="btn-primary px-5 py-2.5 text-sm font-semibold"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)] px-4 pt-[var(--page-top)]">
      <div className="glass max-w-md w-full p-8 text-center">
        <h1 className="text-2xl font-bold text-[var(--ink)] mb-3">
          Something went wrong
        </h1>
        <p className="text-[var(--soft)] text-sm mb-6">
          Something went wrong. Please try again.
        </p>

        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary px-5 py-2.5 text-sm font-semibold"
          >
            Try again
          </button>

          <button
            type="button"
            onClick={() => router.push("/")}
            className="btn-secondary px-5 py-2.5 text-sm font-semibold"
          >
            Go home
          </button>
        </div>
      </div>
    </div>
  );
}
