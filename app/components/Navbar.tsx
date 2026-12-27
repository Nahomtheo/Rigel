"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useState } from "react";
import AnimatedLogo from "./AnimatedLogo";
import ThemeToggle from "./ThemeToggle";

const TiletPattern = ({ opacity = "opacity-[0.07]", size = "28px 28px" }) => (
  <div
    className={`absolute inset-0 ${opacity} pointer-events-none`}
    style={{
      backgroundImage: `
        linear-gradient(45deg,var(--main) 1px,transparent 1px),
        linear-gradient(-45deg,var(--main) 1px,transparent 1px)
      `,
      backgroundSize: size,
    }}
  />
);

export default function Navbar() {
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);

  const navLinks = [
    ["Home", "/"],
    ["Search", "/search"],
    ["Add Listing", "/createlisting"],
  ];

  return (
    <>
      {/* Fixed Header Bar (Pinned to left and right corners) */}
      <header className="fixed top-2 left-4 right-4 z-50 flex items-center justify-between pointer-events-none">
        {/* Left Corner Box: Custom Contour-Fitted Frame */}
        <div className="pointer-events-auto inline-flex items-center relative group">
          <div className="absolute -inset-[1px] bg-gradient-to-r from-[var(--main)] via-[var(--soft)] to-transparent rounded-tl-3xl rounded-br-2xl rounded-tr-md rounded-bl-md opacity-70 blur-[1px] group-hover:opacity-100 transition duration-500" />

          <div className="relative overflow-hidden border border-[var(--line)] bg-[var(--card)]/95 backdrop-blur-xl rounded-tl-3xl rounded-br-2xl rounded-tr-md rounded-bl-md pl-2.5 pr-5 py-1 flex items-center shadow-2xl">
            <TiletPattern opacity="opacity-[0.15]" size="20px 20px" />

            <Link href="/" className="relative z-10 flex items-center gap-2.5">
              <div className="rounded-full p-1 border border-[var(--main)]/70 bg-gradient-to-b from-[var(--card)] to-[var(--bg)] shadow-inner flex items-center justify-center">
                <AnimatedLogo />
              </div>

              <div className="flex flex-col justify-center leading-none">
                <span className="font-serif font-extrabold text-xl tracking-widest bg-gradient-to-r from-[var(--ink)] via-[var(--main)] to-[var(--hi)] text-transparent bg-clip-text drop-shadow-[0_1px_2px_var(--bg)]">
                  Rigel
                </span>
              </div>
            </Link>
          </div>
        </div>

        {/* Right Corner: Oval Split Islands */}
        <div className="pointer-events-auto hidden md:flex items-center gap-2.5">
          {/* 1. Oval links pill hugging the words */}
          <nav
            aria-label="Primary"
            className="relative w-fit overflow-hidden border border-[var(--line)]/80 bg-[var(--card)]/55 backdrop-blur-2xl backdrop-saturate-150 rounded-full px-3 py-1.5 shadow-xl shadow-[var(--bg)]/20 ring-1 ring-white/10"
          >
            <TiletPattern />

            <div className="relative z-10 flex items-center gap-1">
              {navLinks.map(([name, path]) => (
                <Link
                  key={path}
                  href={path}
                  className="px-3.5 py-2 rounded-full text-[var(--ink)] hover:text-[var(--main)] hover:bg-white/5 transition text-sm font-medium whitespace-nowrap shrink-0"
                >
                  {name}
                </Link>
              ))}

              {session && (
                <Link
                  href="/userlisting"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[var(--ink)] hover:text-[var(--main)] hover:bg-white/5 transition text-sm font-medium whitespace-nowrap shrink-0"
                >
                  My Listings
                </Link>
              )}

              {session && (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[var(--ink)] hover:text-[var(--main)] hover:bg-white/5 transition text-sm font-medium whitespace-nowrap shrink-0"
                >
                  Dashboard
                </Link>
              )}
            </div>
          </nav>

          {/* 2. Theme toggle directly (no extra outer box) */}
          <div className="shrink-0 flex items-center justify-center [&>button]:rounded-full">
            <ThemeToggle />
          </div>

          {/* 3. Auth CTA oval pill */}
          {!session ? (
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-full bg-[var(--main)] text-[var(--on)] font-semibold shadow-lg shadow-[var(--main)]/20 ring-1 ring-white/15 hover:brightness-110 hover:-translate-y-0.5 transition whitespace-nowrap shrink-0"
            >
              Login
            </Link>
          ) : (
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="px-5 py-2.5 rounded-full bg-[var(--main)] text-[var(--on)] font-semibold shadow-lg shadow-[var(--main)]/20 ring-1 ring-white/15 hover:brightness-110 hover:-translate-y-0.5 transition whitespace-nowrap shrink-0"
            >
              Logout
            </button>
          )}
        </div>

        {/* Right Corner: Mobile Toggle Button */}
        <div className="pointer-events-auto md:hidden flex items-center gap-2">
          <div className="shrink-0 flex items-center justify-center [&>button]:rounded-full">
            <ThemeToggle />
          </div>
          <button
            onClick={() => setOpen(current => !current)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)]/90 text-[var(--main)] shadow-xl backdrop-blur-xl transition-all hover:bg-[var(--main)]/10 active:scale-95"
          >
            <span className="relative block h-5 w-5">
              <span className={`absolute left-0 top-1/2 h-0.5 w-5 rounded-full bg-current transition-transform duration-300 ${open ? 'translate-y-0 rotate-45' : '-translate-y-1.5'}`} />
              <span className={`absolute left-0 top-1/2 h-0.5 w-5 rounded-full bg-current transition-opacity duration-200 ${open ? 'opacity-0' : 'opacity-100'}`} />
              <span className={`absolute left-0 top-1/2 h-0.5 w-5 rounded-full bg-current transition-transform duration-300 ${open ? 'translate-y-0 -rotate-45' : 'translate-y-1.5'}`} />
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Menu Panel */}
      {open && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/25 md:hidden"
        />
      )}
      <aside
        aria-label="Mobile navigation"
        aria-hidden={!open}
        inert={!open}
        className={`fixed right-4 top-20 z-[60] max-h-[calc(100dvh-6rem-env(safe-area-inset-bottom))] w-[50vw] min-w-40 max-w-xs overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--card)]/95 p-3 shadow-2xl backdrop-blur-xl transition-all duration-300 md:hidden ${open ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-[calc(100%+1rem)] opacity-0'}`}
      >
          <TiletPattern opacity="opacity-[0.12]" />

          <nav className="relative z-10 flex flex-col gap-1" aria-label="Mobile">
            {navLinks.map(([name, path]) => (
              <Link
                key={path}
                onClick={() => setOpen(false)}
                href={path}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--main)]/20 hover:text-[var(--main)]"
              >
                {name}
              </Link>
            ))}

            {session && (
              <Link
                onClick={() => setOpen(false)}
                href="/userlisting"
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--main)]/20 hover:text-[var(--main)]"
              >
                My Listings
              </Link>
            )}

            {session && (
              <Link
                onClick={() => setOpen(false)}
                href="/dashboard"
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--main)]/20 hover:text-[var(--main)]"
              >
                Dashboard
              </Link>
            )}

            {!session ? (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="mt-1 block rounded-xl bg-[var(--main)] px-3 py-2.5 text-center text-sm font-bold text-[var(--on)]"
              >
                Login
              </Link>
            ) : (
              <button
                onClick={() => {
                  setOpen(false);
                  signOut({ callbackUrl: "/" });
                }}
                className="mt-1 w-full rounded-xl bg-[var(--main)] px-3 py-2.5 text-sm font-bold text-[var(--on)]"
              >
                Logout
              </button>
            )}
          </nav>
      </aside>
    </>
  );
}
