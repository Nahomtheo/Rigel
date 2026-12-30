"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MailCheck, Clock } from "lucide-react";

export default function Verification({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();

  const [otp, setOtp] = useState("");
  const [resendTimer, setResendTimer] = useState(30);
  const [expirySeconds, setExpirySeconds] = useState(10 * 60);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  useEffect(() => {
    if (expirySeconds <= 0) {
      setExpired(true);
      return;
    }
    const interval = setInterval(() => {
      setExpirySeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [expirySeconds]);

  const formatClock = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const handleVerify = async (shouldResend: boolean) => {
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
          otp,
          shouldResend,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage(data.message || (shouldResend ? "Verification code resent." : "Email verified!"));
        if (shouldResend) {
          setResendTimer(30);
        } else {
          setTimeout(() => {
            router.push("/login");
          }, 900);
        }
      } else {
        setIsError(true);
        if (data.expired || response.status === 410 || response.status === 404) {
          setExpired(true);
        }
        setMessage(data.error || "Verification failed. Please try again.");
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
          <MailCheck className="w-7 h-7" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold mb-2">Check your email</h1>

        <p className="text-sm text-[var(--soft)] mb-4">
          We sent a 6-digit verification code to your email. Please enter it below to activate your account.
        </p>

        <div className="mb-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--card)]/70 text-xs text-[var(--hi)] font-semibold">
          <Clock className="w-3.5 h-3.5" />
          {expired ? (
            <span>10-minute window expired</span>
          ) : (
            <span>Expires in {formatClock(expirySeconds)} (unverified emails are removed)</span>
          )}
        </div>

        {expired ? (
          <div className="space-y-4">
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
        ) : (
          <>
            <input
              type="text"
              inputMode="numeric"
              value={otp}
              maxLength={6}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="w-full px-4 py-3 text-center text-2xl tracking-[10px]"
            />

            <button
              type="button"
              onClick={() => handleVerify(false)}
              disabled={loading || otp.length !== 6}
              className="btn-primary w-full mt-5 py-3 text-sm font-bold disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify Email"}
            </button>

            <button
              type="button"
              onClick={() => handleVerify(true)}
              disabled={loading || resendTimer > 0}
              className="btn-secondary w-full mt-3 py-3 text-sm font-semibold disabled:opacity-50"
            >
              {resendTimer > 0 ? `Resend code in ${resendTimer}s` : "Resend code"}
            </button>

            {message && (
              <p className={`mt-4 text-sm ${isError ? "text-red-400" : "text-[var(--main)] font-medium"}`}>
                {message}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
