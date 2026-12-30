'use client';

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";

export default function DeleteAccountPage() {
  const { status } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submitRequest = async () => {
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/account/deletion-request", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit your request.");
      setMessage("Your account deletion request has been recorded. Support will contact you if more information is needed.");
      setConfirming(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not submit your request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-16 text-[var(--ink)]">
      <Link href="/" className="text-sm text-[var(--main)] hover:underline">← Back to Rigel Market</Link>
      <section className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 sm:p-8">
        <h1 className="text-3xl font-bold">Request account deletion</h1>
        <p className="mt-4 leading-7 text-[var(--soft)]">Submit a request to remove your Rigel Market account and associated personal information. We review requests and complete deletion from active systems within 30 days, except for information we must retain for legal, security, or fraud prevention reasons.</p>
        <p className="mt-3 leading-7 text-[var(--soft)]">Your listings, profile, and account access may be removed as part of this process. If you cannot sign in, email <a className="text-[var(--main)] underline" href="mailto:nahomtheodros321@gmail.com">nahomtheodros321@gmail.com</a> from your account email.</p>

        {status === "authenticated" ? (
          <div className="mt-6">
            {message && <p role="status" className="mb-4 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
            {error && <p role="alert" className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
            {confirming ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                <p className="font-semibold">Submit this account deletion request?</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button onClick={submitRequest} disabled={submitting} className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-60">
                    {submitting ? "Submitting…" : "Confirm request"}
                  </button>
                  <button onClick={() => setConfirming(false)} disabled={submitting} className="rounded-lg border border-[var(--line)] px-4 py-2 font-semibold">Cancel</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirming(true)} className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-500">Request account deletion</button>
            )}
          </div>
        ) : status === "loading" ? (
          <p className="mt-6 text-sm text-[var(--soft)]">Checking your sign-in…</p>
        ) : (
          <p className="mt-6 rounded-xl border border-[var(--line)] p-4 text-sm">
            <Link className="font-semibold text-[var(--main)] underline" href="/login?callbackUrl=%2Fdelete-account">Sign in</Link> to submit a verified deletion request.
          </p>
        )}

        <p className="mt-6 text-xs text-[var(--soft)]">Read our <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
      </section>
    </main>
  );
}
