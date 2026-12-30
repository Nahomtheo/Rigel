import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import Provider from "./provider";

import Navbar from "./components/Navbar";
import BottomNavbar from "./components/BottomNavbar";
import dynamic from "next/dynamic";

const AiChatWidget = dynamic(() => import("./components/AiChatWidget"));

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-bricolage-grotesque",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://rigelcars.com"),
  title: {
    default: "Rigel Market | Buy and Sell Across Ethiopia",
    template: "%s | Rigel Market",
  },
  description: "Discover and list vehicles, rentals, homes, electronics, clothing and more on Rigel Market, an Ethiopian marketplace connecting local buyers and sellers.",
  applicationName: "Rigel Market",
  category: "marketplace",
  keywords: ["Ethiopia marketplace", "buy and sell Ethiopia", "cars Ethiopia", "rentals Ethiopia", "houses Addis Ababa", "Rigel Market"],
  authors: [{ name: "Rigel Market", url: "https://rigelcars.com" }],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-48.webp", sizes: "48x48", type: "image/webp" },
      { url: "/icons/icon-192.webp", sizes: "192x192", type: "image/webp" },
    ],
    apple: "/icons/icon-192.webp",
  },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_ET",
    url: "https://rigelcars.com",
    siteName: "Rigel Market",
    title: "Rigel Market | Buy and Sell Across Ethiopia",
    description: "Discover and list vehicles, rentals, homes, electronics, clothing and more across Ethiopia.",
    images: [{ url: "/logorigel.png", alt: "Rigel Market" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Rigel Market | Buy and Sell Across Ethiopia",
    description: "Discover and list vehicles, rentals, homes, electronics, clothing and more across Ethiopia.",
    images: ["/logorigel.png"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
};

export const viewport: Viewport = {
  interactiveWidget: "resizes-visual",
};

const marketplaceSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://rigelcars.com/#organization",
      name: "Rigel Market",
      url: "https://rigelcars.com",
      logo: "https://rigelcars.com/logorigel.png",
      email: "nahomtheodros321@gmail.com",
      areaServed: { "@type": "Country", name: "Ethiopia" },
    },
    {
      "@type": "WebSite",
      "@id": "https://rigelcars.com/#website",
      name: "Rigel Market",
      url: "https://rigelcars.com",
      inLanguage: ["en", "am"],
      publisher: { "@id": "https://rigelcars.com/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: "https://rigelcars.com/search?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal?: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${figtree.variable} ${bricolageGrotesque.variable} h-full antialiased scroll-smooth`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col overflow-x-hidden bg-transparent text-[var(--ink)] pb-[var(--mobile-bottom-nav-space)] md:pb-0 selection:bg-[var(--main)]/30 selection:text-[var(--on)]">
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');document.documentElement.dataset.theme=t==='light'||t==='dark'?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(marketplaceSchema).replace(/</g, '\\u003c'),
          }}
        />
        <Provider>
          {/* Header Navigation */}
          <Navbar />
          
          {/* Main Content Area */}
        <main className="flex-1 w-full bg-transparent text-[var(--ink)]">
  {children}
</main>

          {/* Parallel Intercepted Modals */}
          {modal}

          {/* Desktop Footer (Hidden on Mobile viewports) */}
          <footer className="hidden md:block w-full border-t border-[var(--line)] bg-[var(--card)]/85 backdrop-blur-md py-8">
            <div className="max-w-7xl mx-auto px-6 lg:px-8 md:pr-24 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-[var(--soft)] text-xs font-medium tracking-wide">
                © {new Date().getFullYear()} RIGEL MARKET. All rights reserved.
              </p>
              <div className="flex items-center gap-6 text-xs font-semibold text-[var(--soft)] uppercase tracking-wider">
                <Link href="/privacy" className="hover:text-[var(--main)] transition-colors">Privacy</Link>
                <Link href="/delete-account" className="hover:text-[var(--main)] transition-colors">Delete account</Link>
                <Link href="/terms" className="hover:text-[var(--main)] transition-colors">Terms</Link>
                <a href="mailto:nahomtheodros321@gmail.com" className="hover:text-[var(--main)] transition-colors">Support</a>
              </div>
            </div>
          </footer>

          {/* Mobile Tab Navigation bar */}
          <BottomNavbar />

          {/* AI Assistant Chat Widget */}
          <AiChatWidget />
        </Provider>
      </body>
    </html>
  );
}
