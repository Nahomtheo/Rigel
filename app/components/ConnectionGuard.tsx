"use client";

import { useEffect, useState } from "react";
import { Network } from "@capacitor/network";

export default function ConnectionGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const status = await Network.getStatus();
        setOffline(!status.connected);
      } catch {
        setOffline(typeof navigator !== "undefined" ? !navigator.onLine : false);
      }
    };

    checkConnection();

    const listener = Network.addListener("networkStatusChange", (status) => {
      setOffline(!status.connected);
    });

    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      listener.then((handle) => handle.remove());
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (offline) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center p-6">
        <div className="glass p-8 text-center max-w-sm w-full">
          <h1 className="text-3xl font-bold text-[var(--main)]">Rigel</h1>

          <h2 className="mt-5 text-xl font-semibold text-[var(--ink)]">
            Connect to the Internet
          </h2>

          <p className="mt-3 text-sm text-[var(--soft)]">
            Please check your internet connection and try again.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 btn-primary px-6 py-2.5 text-sm font-semibold"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
