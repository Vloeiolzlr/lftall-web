import { notFound } from "next/navigation";
import { ClanProfileView } from "@/components/clans/ClanProfileView";
import { getClanProfile } from "@/lib/api";
import { ClanViewer } from "@/lib/clans";

const VIEWERS: ClanViewer[] = ["guest", "player", "member", "leader"];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const clan = await getClanProfile(null, id);
  return { title: clan ? `[${clan.tag}] ${clan.name} · 클랜 · LFTALL` : "클랜 · LFTALL" };
}

// 보는 사람(viewer)은 실서비스에서 서버가 세션으로 정합니다.
// 목업: /clans/c1?view=guest | player | member | leader  ·  &discord=linked 면 디스코드 연결된 선수
export default async function ClanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; discord?: string }>;
}) {
  const [{ id }, { view, discord }] = await Promise.all([params, searchParams]);
  const clan = await getClanProfile(null, id);
  if (!clan) notFound();
  const viewer = VIEWERS.find((v) => v === view) ?? "player";
  return (
    <>
      {/* TODO: 내 프로필(GET /api/players/me)의 해당 게임 포지션·티어, 세션의 user.discord 로 채우세요 */}
      <ClanProfileView clan={clan} viewer={viewer} me={{ position: "탱커", tier: "마스터", discord: discord === "linked" ? "winterbear#2041" : undefined }} />
    </>
  );
}
