import { TournamentList } from "@/components/tournaments/TournamentList";
import { tournaments } from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import { sortFromParam } from "@/lib/list-sort";
import { TournamentBadge, TournamentCard, TournamentFilter, TournamentGame, TOURNAMENT_GAMES } from "@/lib/tournaments";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

// 문구는 messages/*.json 의 "tournaments" (L-2b 영어 버전, #137)
export async function generateMetadata() {
  const t = await getTranslations("tournaments");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/tournaments", locale: (await getLocale()) as Locale });
}

/** 한 번에 받는 개수 — 「더 보기」로 다음 묶음 */
const TOURNAMENT_PAGE_SIZE = 20;

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** 필터의 단일 소스는 주소 (?badge=HOST&game=VAL&open=1&sort=popular) — 같은 값이 GET /api/tournaments 로 넘어가요 */
function filterOf(sp: Raw): TournamentFilter {
  const badge = one(sp.badge);
  const game = one(sp.game);
  return {
    badge: badge === "HOST" || badge === "REPORT" ? (badge as TournamentBadge) : undefined,
    game: TOURNAMENT_GAMES.includes(game as TournamentGame) ? (game as TournamentGame) : undefined,
    excludeClosed: one(sp.open) === "1",
    sort: sortFromParam(sp.sort),
  };
}

export default async function TournamentsPage({ searchParams }: { searchParams: Promise<Raw> }) {
  const filter = filterOf(await searchParams);
  let items: TournamentCard[] = [];
  let total = 0;
  let error: string | null = null;
  try {
    const page = await tournaments.list({ ...filter, page: 0, size: TOURNAMENT_PAGE_SIZE });
    items = page.content;
    total = page.totalElements;
  } catch {
    error = (await getTranslations("tournaments"))("loadError");
  }
  // key: 필터가 바뀌면 목록(더 보기로 붙인 것 포함)을 새로 시작
  return <TournamentList key={JSON.stringify(filter)} filter={filter} initial={items} total={total} error={error} pageSize={TOURNAMENT_PAGE_SIZE} />;
}
