import { PlayersBrowser } from "@/components/players/PlayersBrowser";
import { USE_MOCK, players as playersApi } from "@/lib/api";
import { mockPlayers } from "@/lib/mock-players";
import { RawSearchParams } from "@/lib/postings";
import { playerFiltersFromSearchParams } from "@/lib/players";
import { pageMeta } from "@/lib/seo";
import { sortParam } from "@/lib/list-sort";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

// 문구는 messages/*.json 의 "players" (L-2a 영어 버전, #135)
export async function generateMetadata() {
  const t = await getTranslations("players");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/players", locale: (await getLocale()) as Locale });
}

// 필터의 단일 소스는 URL 쿼리스트링입니다.
// 서버 GET /api/players 는 목록 전체(최대 500줄)를 주고, 거르기 · 탭 건수는 목업과 똑같이 화면에서 합니다.
export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = playerFiltersFromSearchParams(await searchParams);
  const players = USE_MOCK ? mockPlayers : await playersApi.list(sortParam(filters.sort));

  return (
    <>
      {/* 상단 띠 · 사이드바 · 목록은 필터 상태를 공유하므로 PlayersBrowser 가 함께 그립니다 */}
      <PlayersBrowser players={players} initialFilters={filters} />
    </>
  );
}
