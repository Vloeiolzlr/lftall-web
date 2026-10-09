import { PlayersBrowser } from "@/components/players/PlayersBrowser";
import { mockPlayers } from "@/lib/mock-players";
import { RawSearchParams } from "@/lib/postings";
import { playerFiltersFromSearchParams } from "@/lib/players";

export const metadata = { title: "선수 찾기 · LFTALL" };

// 필터의 단일 소스는 URL 쿼리스트링입니다.
// TODO: GET /api/players?kind=&game=&position=&tier=&region=&level=&open=&q=
//       서버가 붙으면 같은 파라미터가 그대로 넘어갑니다(목업은 클라이언트에서 필터).
export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = playerFiltersFromSearchParams(await searchParams);

  return (
    <>
      {/* 상단 띠 · 사이드바 · 목록은 필터 상태를 공유하므로 PlayersBrowser 가 함께 그립니다 */}
      <PlayersBrowser players={mockPlayers} initialFilters={filters} />
    </>
  );
}
