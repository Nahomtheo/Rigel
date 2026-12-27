"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Home, 
  Search, 
  LayoutGrid, 
  PlusSquare, 
  MessageSquareText, 
  User 
} from "lucide-react";
import clsx from "clsx";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";

export default function BottomNavbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [textEntryFocused, setTextEntryFocused] = useState(false);

  useEffect(() => {
    const visualViewport = window.visualViewport;
    const isTextEntry = (element: Element | null) => element instanceof HTMLElement && (
      element.matches('textarea, [contenteditable="true"], input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"])')
    );
    const updateKeyboardInset = () => {
      const visibleBottom = visualViewport
        ? visualViewport.height + visualViewport.offsetTop
        : window.innerHeight;
      const keyboardInset = Math.max(0, window.innerHeight - visibleBottom);
      document.documentElement.style.setProperty("--keyboard-inset", `${keyboardInset}px`);
    };
    const updateFocusState = () => {
      setTextEntryFocused(
        window.matchMedia("(max-width: 767px)").matches && isTextEntry(document.activeElement)
      );
    };
    const handleFocusOut = () => requestAnimationFrame(updateFocusState);

    updateKeyboardInset();
    updateFocusState();
    visualViewport?.addEventListener("resize", updateKeyboardInset);
    visualViewport?.addEventListener("scroll", updateKeyboardInset);
    window.addEventListener("resize", updateKeyboardInset);
    window.addEventListener("resize", updateFocusState);
    document.addEventListener("focusin", updateFocusState);
    document.addEventListener("focusout", handleFocusOut);

    return () => {
      visualViewport?.removeEventListener("resize", updateKeyboardInset);
      visualViewport?.removeEventListener("scroll", updateKeyboardInset);
      window.removeEventListener("resize", updateKeyboardInset);
      window.removeEventListener("resize", updateFocusState);
      document.removeEventListener("focusin", updateFocusState);
      document.removeEventListener("focusout", handleFocusOut);
      document.documentElement.style.removeProperty("--keyboard-inset");
      document.documentElement.style.removeProperty("--mobile-bottom-nav-space");
      document.body.style.paddingBottom = "";
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--mobile-bottom-nav-space",
      textEntryFocused ? "0px" : "4rem"
    );
    document.body.style.paddingBottom = textEntryFocused ? "0px" : "";
  }, [textEntryFocused]);

  const navItems = [
    { name: "Home", href: "/", icon: Home },
    { name: "Search", href: "/search", icon: Search },
    { name: "My listing", href: "/userlisting", icon: LayoutGrid, authRequired: true },
    { name: "List", href: "/createlisting", icon: PlusSquare, authRequired: true },
    { name: "Inbox", href: "/chat", icon: MessageSquareText, authRequired: true },
    { name: "Profile", href: "/dashboard", icon: User, authRequired: true },
  ];

  if (textEntryFocused) return null;

  return (
    <nav className="fixed inset-x-0 bottom-[var(--keyboard-inset,0px)] z-50 border-t border-[var(--line)] bg-[var(--card)]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl shadow-[0_-8px_28px_color-mix(in_srgb,var(--bg)_28%,transparent)] md:hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--hi)]/55 to-transparent" />
      <div className="flex h-16 items-center justify-around px-2">
        {navItems.map((item) => {
          // Only render authRequired items if session exists
          if (item.authRequired && !session) {
            return null;
          }

          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={clsx(
                "flex min-w-0 flex-col items-center justify-center gap-0.5 text-xs font-medium py-1.5 px-2.5 rounded-full transition-all",
                isActive
                  ? "bg-[var(--main)] text-[var(--on)] font-semibold shadow-[0_4px_14px_color-mix(in_srgb,var(--main)_32%,transparent)]"
                  : "text-[var(--soft)] hover:text-[var(--ink)] hover:bg-[var(--line)]/40"
              )}
            >
              <Icon className={clsx("w-5 h-5", isActive ? "text-[var(--on)]" : "text-current")} />
              <span className="not-sr-only whitespace-nowrap text-[10px] sm:text-xs">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
