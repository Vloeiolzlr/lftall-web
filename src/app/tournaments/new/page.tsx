import { redirect } from "next/navigation";
import { ApiError, auth, USE_MOCK } from "@/lib/api";
import { TipPrefill, TournamentFormView } from "@/components/tournaments/TournamentFormView";
import { TOURNAMENT_GAMES, TournamentGame } from "@/lib/tournaments";

export const metadata = { title: "대회 올리기 · LFTALL", robots: { index: false } };

// 로그인한 회원 누구나 (선수 · 구단 · 주최자 · 관리자). 로그인이 안 됐으면 /login 으로 갔다가 돌아와요
// ?tip=&src=&game=&memo= 는 관리자 「이 공유로 글 쓰기」(#125) — 관리자에게만 채워 보여 줘요
export default async function TournamentNewPage({ searchParams }: { searchParams: Promise<{ tip?: string; src?: string; game?: string; memo?: string }> }) {
  const q = await searchParams;
  let admin = USE_MOCK;
  if (!USE_MOCK) {
    const me = await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect("/login?next=/tournaments/new");
      throw e;
    });
    admin = me.role === "ADMIN";
  }
  const tip: TipPrefill | undefined =
    admin && q.tip && q.src
      ? { id: q.tip, sourceUrl: q.src, game: TOURNAMENT_GAMES.includes(q.game as TournamentGame) ? (q.game as TournamentGame) : undefined, memo: q.memo }
      : undefined;
  return <TournamentFormView tip={tip} />;
}
