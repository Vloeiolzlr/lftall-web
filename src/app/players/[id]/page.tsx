import { notFound, redirect } from "next/navigation";
import { PlayerProfileView, PlayerMatch, PlayerViewer } from "@/components/players/PlayerProfileView";
import { ApiError, USE_MOCK, players as playersApi } from "@/lib/api";
import { mockPlayer, mockPlayerMatches } from "@/lib/mock-player";
import { mockPlayers } from "@/lib/mock-players";
import { pickSimilarPlayers } from "@/lib/players";
import { PlayerProfile, PlayerSummary } from "@/lib/types";

export const metadata = { title: "선수 프로필 · LFTALL" };

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let player: PlayerProfile;
  let matches: PlayerMatch[] = [];
  let all: PlayerSummary[] = mockPlayers;
  // 목업은 화면 위 데모 스위치로 보는 사람을 바꿔 봅니다 (viewer 없음)
  let viewer: PlayerViewer | undefined;

  if (USE_MOCK) {
    player = mockPlayer;
    matches = mockPlayerMatches;
  } else {
    // 지금 보는 사람: 내 프로필을 읽어 보고 판단 (401 = 비로그인, 404 = 선수 프로필 없는 계정 · 구단 등)
    const me = await playersApi.get("me").catch((e: unknown) => {
      if (e instanceof ApiError && (e.status === 401 || e.status === 404)) return e.status;
      throw e;
    });
    // 메뉴의 "공개 프로필 보기" 는 /players/me 로 옵니다 → 내 진짜 주소로 보냄
    if (id === "me") {
      if (me === 401) redirect("/login?next=/players/me");
      if (me === 404) notFound();
      redirect(`/players/${me.playerId}`);
    }

    try {
      player = await playersApi.get(id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
    viewer = me === 401 ? "GUEST" : typeof me === "object" && me.playerId === player.playerId ? "SELF" : "MEMBER";

    // 매칭 공고 · 비슷한 선수는 실패해도 프로필은 보여줍니다.
    try {
      const found = await playersApi.matches(id);
      matches = found.map((p) => ({
        postingId: p.postingId,
        title: p.title,
        meta: `${p.org.name} · ${p.employmentType} · ${p.region}`,
        deadline: p.deadline,
      }));
    } catch {
      matches = [];
    }
    all = await playersApi.list().catch(() => []);
  }

  // 비슷한 선수 — 선수 역할이 있으면 선수 축, 스태프만이면 스태프 축으로 찾습니다. 서버 모드도 목록(GET /api/players)에서 고릅니다.
  const isPlayer = (player.roles ?? ["PLAYER"]).includes("PLAYER");
  const similar = pickSimilarPlayers(all, {
    playerId: player.playerId,
    gameTitle: player.gameTitle,
    position: isPlayer ? player.position : player.staffPosition ?? player.position,
    kind: isPlayer ? "PLAYER" : "STAFF",
  });

  return (
    <>
      <PlayerProfileView player={player} matches={matches} similar={similar} viewer={viewer} />
    </>
  );
}
