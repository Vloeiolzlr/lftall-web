import { getPublicNotices, getRecruits, postings, tournaments } from "@/lib/api";
import { EMPTY_FILTERS } from "@/lib/postings";
import { gameNameOf } from "@/lib/tournaments";
import { joinDot, snippet } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

// /rss.xml — 새 공고 · 클랜원 모집 글 · 대회 · 공지 최신 50개 (#172)
// 네이버 서치어드바이저 「요청 → RSS 제출」에 등록하면 새 글을 빨리 수집해 가요. 한국어 주소만 넣어요.
// 서버가 안 되면 그 목록만 빼고 냅니다 (사이트맵과 같은 방식). CDN 에 10분 캐시.
export const dynamic = "force-dynamic";

const LIMIT = 50;

type Item = { title: string; path: string; date: string; description: string };

async function safe<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch {
    return [];
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** "2026-12-08" · ISO 시각 모두 RSS 날짜(RFC 822)로 — 날짜만 있으면 UTC 0시 */
function rfc822(s: string): string {
  const d = new Date(s.length === 10 ? `${s}T00:00:00Z` : s);
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

export async function GET() {
  const [playerPostings, staffPostings, recruits, tourneys, notices] = await Promise.all([
    safe(async () => (await postings.list({ ...EMPTY_FILTERS, kind: "PLAYER", sort: "latest" }, 0, LIMIT)).content),
    safe(async () => (await postings.list({ ...EMPTY_FILTERS, kind: "STAFF", sort: "latest" }, 0, LIMIT)).content),
    safe(() => getRecruits()),
    safe(async () => (await tournaments.list({ sort: "latest", size: LIMIT })).content),
    safe(() => getPublicNotices()),
  ]);

  const items: Item[] = [
    ...[...playerPostings, ...staffPostings].map((p) => ({
      title: `[구인공고] ${p.title}`,
      path: `/postings/${p.postingId}`,
      date: p.createdAt,
      description: joinDot(p.org.name, p.gameTitle),
    })),
    ...recruits.map((r) => ({
      title: `[클랜원 모집] ${r.title}`,
      path: `/clans/recruit/${r.recruitId}`,
      date: r.postedAt,
      description: joinDot(`[${r.tag}] ${r.name}`, r.games.join(", ")),
    })),
    ...tourneys.map((t) => ({
      title: `[대회] ${t.title}`,
      path: `/tournaments/${t.id}`,
      date: t.createdAt,
      description: joinDot(gameNameOf(t), t.hostName, snippet(t.prize, 80)),
    })),
    ...notices.map((n) => ({
      title: `[공지] ${n.title}`,
      path: `/notices/${n.noticeId}`,
      date: n.publishedAt,
      description: n.summary || snippet(n.body, 150),
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, LIMIT);

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
    `<channel>`,
    `<title>${esc(SITE_NAME)}</title>`,
    `<link>${SITE_URL}</link>`,
    `<description>${esc(SITE_DESCRIPTION)}</description>`,
    `<language>ko</language>`,
    `<atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />`,
    ...items.map((i) =>
      [
        `<item>`,
        `<title>${esc(i.title)}</title>`,
        `<link>${SITE_URL}${i.path}</link>`,
        `<guid isPermaLink="true">${SITE_URL}${i.path}</guid>`,
        `<pubDate>${rfc822(i.date)}</pubDate>`,
        `<description>${esc(i.description)}</description>`,
        `</item>`,
      ].join(""),
    ),
    `</channel>`,
    `</rss>`,
    ``,
  ].join("\n");

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=600, stale-while-revalidate=600" },
  });
}
