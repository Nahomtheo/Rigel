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
    const virtualKeyboard = (navigator as Navigator & {
      virtualKeyboard?: EventTarget & { boundingRect?: DOMRect };
    }).virtualKeyboard;
    let keyboardWasOpen = false;
    let keyboardDismissedWhileFocused = false;
    let baselineWindowHeight = window.innerHeight;
    let baselineVisualHeight = visualViewport?.height ?? window.innerHeight;
    const isTextEntry = (element: Element | null) => element instanceof HTMLElement && (
      element.matches('textarea, [contenteditable="true"], input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"])')
    );
    const applyKeyboardState = (open: boolean) => {
      const root = document.documentElement;
      const assistantInputFocused = document.activeElement instanceof HTMLElement &&
        document.activeElement.matches("[data-ai-chat-input]");
      root.classList.toggle("mobile-keyboard-open", open);
      root.classList.toggle("ai-assistant-input-focused", open && assistantInputFocused);
      document.documentElement.style.setProperty(
        "--mobile-bottom-nav-space",
        open ? "0px" : "calc(4rem + env(safe-area-inset-bottom))"
      );
      document.body.style.paddingBottom = open ? "0px" : "";
      setKeyboardOpen(open);
    };
    const updateKeyboardInset = () => {
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      const activeTextEntry = isTextEntry(document.activeElement);
      const layoutInset = Math.max(0, baselineWindowHeight - window.innerHeight);
      const visualInset = visualViewport
        ? Math.max(0, baselineVisualHeight - visualViewport.height)
        : 0;
      const virtualKeyboardInset = virtualKeyboard?.boundingRect?.height ?? 0;
      const keyboardDetected = Math.max(layoutInset, visualInset, virtualKeyboardInset) > 100;
      const keyboardInset = layoutInset > 100
        ? 0
        : Math.max(visualInset, virtualKeyboardInset);

      document.documentElement.style.setProperty("--keyboard-inset", `${keyboardInset}px`);

      if (!isMobile) {
        keyboardWasOpen = false;
        keyboardDismissedWhileFocused = false;
        applyKeyboardState(false);
      } else if (keyboardDetected && (activeTextEntry || virtualKeyboardInset > 100 || keyboardWasOpen)) {
        keyboardWasOpen = true;
        keyboardDismissedWhileFocused = false;
        applyKeyboardState(true);
      } else if (keyboardWasOpen) {
        keyboardWasOpen = false;
        keyboardDismissedWhileFocused = true;
        applyKeyboardState(false);
      } else if (keyboardDismissedWhileFocused) {
        applyKeyboardState(false);
      } else {
        applyKeyboardState(activeTextEntry);
      }

      if (!activeTextEntry && !keyboardDetected) {
        baselineWindowHeight = window.innerHeight;
        baselineVisualHeight = visualViewport?.height ?? window.innerHeight;
      }
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (window.matchMedia("(max-width: 767px)").matches && isTextEntry(event.target as Element)) {
        keyboardDismissedWhileFocused = false;
        applyKeyboardState(true);
      }
    };
    const handleFocusOut = () => {
      requestAnimationFrame(() => {
        if (!isTextEntry(document.activeElement)) updateKeyboardInset();
      });
    };

    const initialFrame = requestAnimationFrame(updateKeyboardInset);
    visualViewport?.addEventListener("resize", updateKeyboardInset);
    visualViewport?.addEventListener("scroll", updateKeyboardInset);
    virtualKeyboard?.addEventListener("geometrychange", updateKeyboardInset);
    window.addEventListener("resize", updateKeyboardInset);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);

    return () => {
      cancelAnimationFrame(initialFrame);
      visualViewport?.removeEventListener("resize", updateKeyboardInset);
      visualViewport?.removeEventListener("scroll", updateKeyboardInset);
      virtualKeyboard?.removeEventListener("geometrychange", updateKeyboardInset);
      window.removeEventListener("resize", updateKeyboardInset);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
      document.documentElement.style.removeProperty("--keyboard-inset");
      document.documentElement.style.removeProperty("--mobile-bottom-nav-space");
      document.documentElement.classList.remove("mobile-keyboard-open", "ai-assistant-input-focused");
      document.body.style.paddingBottom = "";
    };
  }, []);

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
