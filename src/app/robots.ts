import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// /robots.txt (8-7 SEO, #54)
// 로그인 · 내 정보 같은 비공개 화면은 막지 않고 next.config.mjs 의 X-Robots-Tag: noindex 로 빼요.
// (여기서 막으면 로봇이 noindex 표시를 못 읽어서 주소만 검색에 남을 수 있어요)
//
// AI 검색 · 학습 로봇도 모두 허용 (8-8 AEO, #67 — 지금은 노출이 목적).
// 이름을 따로 적은 로봇은 "*" 규칙을 안 읽어서, 막을 주소를 같이 적어요.
const DISALLOW = ["/api/", "/oauth2/"];
// Meta AI 검색 로봇은 막아요 (#210) — 12시간에 5천 번 넘게 긁어서 Vercel CPU 한도를 다 썼어요.
// Vercel 방화벽에도 같은 로봇 차단 규칙이 있어요. 링크 미리보기 로봇(facebookexternalhit)은 그대로 허용.
const BLOCKED_BOTS = ["meta-webindexer", "meta-externalagent"];
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: AI_BOTS, allow: "/", disallow: DISALLOW },
      { userAgent: BLOCKED_BOTS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
