import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { PlayerProfileView, PlayerMatch } from "@/components/players/PlayerProfileView";
import { ApiError, USE_MOCK, players as playersApi } from "@/lib/api";
import { mockPlayer, mockPlayerMatches } from "@/lib/mock-player";
import { PlayerProfile } from "@/lib/types";

export const metadata = { title: "선수 프로필 · LFTALL" };

export default async function PlayerPage({ params }: { params: { id: string } }) {
  let player: PlayerProfile;
  let matches: PlayerMatch[] = [];

  if (USE_MOCK) {
    player = mockPlayer;
    matches = mockPlayerMatches;
  } else {
    try {
      player = await playersApi.get(params.id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
    // 매칭 공고는 실패해도 프로필은 보여줍니다.
    try {
      const found = await playersApi.matches(params.id);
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

  // TODO: 세션의 playerId 와 일치하면 <PlayerProfileView isSelf /> 로 넘기고 데모 스위치 제거
  return (
    <>
      <Header />
      <PlayerProfileView player={player} matches={matches} />
    </>
  );
}
