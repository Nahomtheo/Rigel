"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { MailCheck, Clock, CheckCircle2 } from "lucide-react";

function VerificationContent({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [resendTimer, setResendTimer] = useState(30);
  const [expirySeconds, setExpirySeconds] = useState(10 * 60);
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [expiredFromServer, setExpiredFromServer] = useState(false);
  const autoVerifiedRef = useRef(false);
  const expired = expiredFromServer || (expirySeconds <= 0 && !verified && !token);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  useEffect(() => {
    if (verified || token || expirySeconds <= 0) return;
    const interval = setInterval(() => {
      setExpirySeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [expirySeconds, verified, token]);

  useEffect(() => {
    if (!token || autoVerifiedRef.current) return;
    autoVerifiedRef.current = true;

    (async () => {
      try {
        const { id } = await params;
        setLoading(true);
        setMessage("Verifying your email...");
        setIsError(false);

        const response = await fetch("/api/otp-verification", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userid: id, token }),
        });

        const data = await response.json();
        if (response.ok && data.success) {
          setVerified(true);
          setMessage(data.message || "Email verified! Redirecting to sign in...");
          setTimeout(() => {
            router.push("/login");
          }, 1200);
        } else {
          setIsError(true);
          if (data.expired || response.status === 410 || response.status === 404) {
            setExpiredFromServer(true);
          }
          setMessage(data.error || "Invalid or expired verification link.");
        }
      } catch {
        setIsError(true);
        setMessage("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, [token, params, router]);

  const formatClock = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const handleResend = async () => {
    try {
      const { id } = await params;
      setLoading(true);
      setMessage("");
      setIsError(false);

      const response = await fetch("/api/otp-verification", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userid: id,
          shouldResend: true,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setResendTimer(30);
        setMessage(data.message || "Verification link resent. Please check your email.");
      } else {
        setIsError(true);
        if (data.expired || response.status === 410 || response.status === 404) {
          setExpiredFromServer(true);
        }
        setMessage(data.error || "Could not resend verification link.");
      }
    } catch {
      setIsError(true);
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center p-4 pt-[var(--page-top)] pb-24">
      <div className="glass p-6 sm:p-8 w-full max-w-md text-center">
        <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-[var(--main)]/15 border border-[var(--main)]/35 flex items-center justify-center text-[var(--main)]">
          {verified ? <CheckCircle2 className="w-7 h-7" /> : <MailCheck className="w-7 h-7" />}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold mb-2">
          {verified ? "Email verified" : "Check your email"}
        </h1>

        {!verified && !expired && !token && (
          <>
            <p className="text-sm text-[var(--soft)] mb-4">
              We sent a verification link to your email address. Open your inbox and click the link to activate your account.
            </p>

            <div className="mb-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--card)]/70 text-xs text-[var(--hi)] font-semibold">
              <Clock className="w-3.5 h-3.5" />
              <span>Expires in {formatClock(expirySeconds)} (unverified emails are removed)</span>
            </div>

            <button
              type="button"
              onClick={handleResend}
              disabled={loading || resendTimer > 0}
              className="btn-secondary w-full py-3 text-sm font-semibold disabled:opacity-50"
            >
              {resendTimer > 0 ? `Resend link in ${resendTimer}s` : "Resend verification link"}
            </button>
          </>
        )}

        {expired && !verified && (
          <div className="space-y-4 mt-2">
            <p className="text-sm text-red-400">
              {message || "Your 10-minute verification window expired and the unverified email was removed."}
            </p>
            <Link
              href="/signup"
              className="btn-primary inline-flex w-full items-center justify-center py-3 text-sm font-bold"
            >
              Sign up again
            </Link>
          </div>
        )}

        {message && !expired && (
          <p className={`mt-4 text-sm ${isError ? "text-red-400" : "text-[var(--main)] font-medium"}`}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

export default function Verification({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <VerificationContent params={params} />
    </Suspense>
  );
}
