import { PlayersBrowser } from "@/components/players/PlayersBrowser";
import { USE_MOCK, players as playersApi } from "@/lib/api";
import { mockPlayers } from "@/lib/mock-players";
import { RawSearchParams } from "@/lib/postings";
import { playerFiltersFromSearchParams } from "@/lib/players";
import { pageMeta } from "@/lib/seo";
import { sortParam } from "@/lib/list-sort";

export const metadata = pageMeta({
  title: "선수 찾기 — 오버워치 2 · 발로란트 · 롤 선수 · LFTALL",
  description: "팀을 찾는 오버워치 2 · 발로란트 · 리그 오브 레전드 선수 프로필. 포지션 · 티어 · 지역으로 찾아 팀에 맞는 선수에게 연락하세요.",
  path: "/players",
});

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
