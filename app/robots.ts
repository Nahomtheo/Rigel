import { MetadataRoute } from "next";

const SITE_URL = "https://rigelcars.com";

const DISALLOW_PRIVATE = [
  "/admin/",
  "/api/",
  "/dashboard/",
  "/chat/",
  "/Inbox/",
  "/reset-password/",
  "/forgot-password/",
  "/login",
  "/signup",
  "/createlisting",
  "/userlisting/",
  "/verification/",
];

const ALLOW_PUBLIC = [
  "/",
  "/search",
  "/listing/",
  "/user/",
  "/privacy",
  "/delete-account",
  "/llms.txt",
  "/sitemap.xml",
];

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "GoogleOther",
  "Applebot",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "Amazonbot",
  "Bytespider",
  "CCBot",
  "cohere-ai",
  "AI2Bot",
  "DuckAssistBot",
  "MistralAI-User",
  "YouBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOW_PRIVATE,
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: ALLOW_PUBLIC,
        disallow: DISALLOW_PRIVATE,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
