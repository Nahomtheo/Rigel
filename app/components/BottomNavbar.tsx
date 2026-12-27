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
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const visualViewport = window.visualViewport;
    let keyboardWasOpen = false;
    let keyboardDismissedWhileFocused = false;
    const isTextEntry = (element: Element | null) => element instanceof HTMLElement && (
      element.matches('textarea, [contenteditable="true"], input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"])')
    );
    const updateKeyboardInset = () => {
      const visibleBottom = visualViewport
        ? visualViewport.height + visualViewport.offsetTop
        : window.innerHeight;
      const keyboardInset = Math.max(0, window.innerHeight - visibleBottom);
      document.documentElement.style.setProperty("--keyboard-inset", `${keyboardInset}px`);
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      if (!isMobile) {
        keyboardWasOpen = false;
        keyboardDismissedWhileFocused = false;
        setKeyboardOpen(false);
      } else if (keyboardInset > 100) {
        keyboardWasOpen = true;
        keyboardDismissedWhileFocused = false;
        setKeyboardOpen(true);
      } else if (keyboardWasOpen) {
        keyboardWasOpen = false;
        keyboardDismissedWhileFocused = true;
        setKeyboardOpen(false);
      } else if (keyboardDismissedWhileFocused) {
        setKeyboardOpen(false);
      } else {
        setKeyboardOpen(isTextEntry(document.activeElement));
      }
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (window.matchMedia("(max-width: 767px)").matches && isTextEntry(event.target as Element)) {
        keyboardDismissedWhileFocused = false;
        setKeyboardOpen(true);
      }
    };
    const handleFocusOut = () => {
      requestAnimationFrame(() => {
        if (!isTextEntry(document.activeElement)) {
          keyboardWasOpen = false;
          keyboardDismissedWhileFocused = false;
          setKeyboardOpen(false);
        }
      });
    };

    const initialFrame = requestAnimationFrame(updateKeyboardInset);
    visualViewport?.addEventListener("resize", updateKeyboardInset);
    visualViewport?.addEventListener("scroll", updateKeyboardInset);
    window.addEventListener("resize", updateKeyboardInset);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);

    return () => {
      cancelAnimationFrame(initialFrame);
      visualViewport?.removeEventListener("resize", updateKeyboardInset);
      visualViewport?.removeEventListener("scroll", updateKeyboardInset);
      window.removeEventListener("resize", updateKeyboardInset);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
      document.documentElement.style.removeProperty("--keyboard-inset");
      document.documentElement.style.removeProperty("--mobile-bottom-nav-space");
      document.body.style.paddingBottom = "";
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--mobile-bottom-nav-space",
      keyboardOpen ? "0px" : "calc(4rem + env(safe-area-inset-bottom))"
    );
    document.body.style.paddingBottom = keyboardOpen ? "0px" : "";
  }, [keyboardOpen]);

  const navItems = [
    { name: "Home", href: "/", icon: Home },
    { name: "Search", href: "/search", icon: Search },
    { name: "My listing", href: "/userlisting", icon: LayoutGrid, authRequired: true },
    { name: "List", href: "/createlisting", icon: PlusSquare, authRequired: true },
    { name: "Inbox", href: "/chat", icon: MessageSquareText, authRequired: true },
    { name: "Profile", href: "/dashboard", icon: User, authRequired: true },
  ];

  if (keyboardOpen) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--line)] bg-[var(--card)]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl shadow-[0_-8px_28px_color-mix(in_srgb,var(--bg)_28%,transparent)] md:hidden">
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
