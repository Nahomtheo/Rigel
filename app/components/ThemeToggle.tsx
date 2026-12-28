"use client";

import { useSyncExternalStore } from "react";
import { useAppTheme } from "@/app/provider";
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export default function ThemeToggle() {
  const mounted = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const { resolvedTheme, setTheme } = useAppTheme();

  if (!mounted) {
    return null;
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="pointer-events-auto p-2 rounded-xl border border-[var(--line)] bg-[var(--card)]/80 text-[var(--main)] backdrop-blur-xl shadow-md hover:bg-[var(--main)]/10 active:scale-95 transition-all"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <SunIcon className="h-5 w-5" />
      ) : (
        <MoonIcon className="h-5 w-5" />
      )}
    </button>
  );
}
