import { notFound } from "next/navigation";
import { PlayerProfileView, PlayerMatch } from "@/components/players/PlayerProfileView";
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
  let similar: PlayerSummary[] = [];

  if (USE_MOCK) {
    player = mockPlayer;
    matches = mockPlayerMatches;
  } else {
    try {
      player = await playersApi.get(id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
    // 매칭 공고는 실패해도 프로필은 보여줍니다.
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
  }

  // 비슷한 선수 — 선수 역할이 있으면 선수 축, 스태프만이면 스태프 축으로 찾습니다.
  // TODO: GET /api/players?kind=&game=&position=&exclude={id}&limit=4 가 생기면 서버 결과로 교체
  const isPlayer = (player.roles ?? ["PLAYER"]).includes("PLAYER");
  similar = pickSimilarPlayers(mockPlayers, {
    playerId: player.playerId,
    gameTitle: player.gameTitle,
    position: isPlayer ? player.position : player.staffPosition ?? player.position,
    kind: isPlayer ? "PLAYER" : "STAFF",
  });

  // TODO: 세션의 playerId 와 일치하면 <PlayerProfileView isSelf /> 로 넘기고 데모 스위치 제거
  return (
    <>
      <PlayerProfileView player={player} matches={matches} similar={similar} />
    </>
  );
}
