import { TournamentList } from "@/components/tournaments/TournamentList";
import { tournaments } from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import { sortFromParam } from "@/lib/list-sort";
import { TournamentBadge, TournamentCard, TournamentFilter, TournamentGame, TOURNAMENT_GAMES } from "@/lib/tournaments";

export const metadata = pageMeta({
  title: "대회 정보 — 오버워치 2 · 발로란트 · 롤 아마추어 대회 모음 · LFTALL",
  description: "오버워치 2 · 발로란트 · 리그 오브 레전드와 여러 게임의 아마추어 · 대학 · 커뮤니티 대회 정보 모음. 신청 마감 · 상금 · 참가 조건을 보고 원문 링크에서 신청하세요.",
  path: "/tournaments",
});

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
    error = "대회 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
  // key: 필터가 바뀌면 목록(더 보기로 붙인 것 포함)을 새로 시작
  return <TournamentList key={JSON.stringify(filter)} filter={filter} initial={items} total={total} error={error} pageSize={TOURNAMENT_PAGE_SIZE} />;
}
