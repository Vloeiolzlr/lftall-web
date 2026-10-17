import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// /robots.txt (8-7 SEO, #54)
// 로그인 · 내 정보 같은 비공개 화면은 막지 않고 next.config.mjs 의 X-Robots-Tag: noindex 로 빼요.
// (여기서 막으면 로봇이 noindex 표시를 못 읽어서 주소만 검색에 남을 수 있어요)
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/oauth2/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
