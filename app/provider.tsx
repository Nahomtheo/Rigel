"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SessionProvider } from "next-auth/react";

type Theme = "light" | "dark" | "system";
type ResolvedTheme = Exclude<Theme, "system">;

type ThemeContextValue = {
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useAppTheme must be used inside Providers");
  return context;
}

function getResolvedTheme(theme: Theme, prefersDark: boolean): ResolvedTheme {
  return theme === "system" ? (prefersDark ? "dark" : "light") : theme;
}

export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("dark");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    let theme: Theme = "system";

    try {
      const savedTheme = localStorage.getItem("theme");
      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        theme = savedTheme;
      }
    } catch {
      // The system preference remains available if storage is disabled.
    }

    const applyTheme = () => {
      const nextTheme = getResolvedTheme(theme, media.matches);
      document.documentElement.dataset.theme = nextTheme;
      setResolvedTheme(nextTheme);
    };

    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, []);

  const setTheme = useCallback((theme: Theme) => {
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Keep the current page theme even if storage is disabled.
    }

    const nextTheme = getResolvedTheme(
      theme,
      window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
    document.documentElement.dataset.theme = nextTheme;
    setResolvedTheme(nextTheme);
  }, []);

  const value = useMemo(() => ({ resolvedTheme, setTheme }), [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={value}>
      <SessionProvider>{children}</SessionProvider>
    </ThemeContext.Provider>
  );
}
