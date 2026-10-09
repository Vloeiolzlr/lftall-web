import { ClanBoard } from "@/components/clans/ClanBoard";
import { getBoardGames } from "@/lib/api";

export const metadata = { title: "대전 게시판 · LFTALL" };

// 목업 확인: /clans/board?as=player 로 선수(용병) 시점
export default async function ClanBoardPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const { as } = await searchParams;
  const boards = await getBoardGames(null, as === "player" ? "player" : "leader");
  return (
    <>
      <ClanBoard boards={boards} />
    </>
  );
}
