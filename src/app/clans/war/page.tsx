import { ClanWarBoard } from "@/components/clans/ClanWarBoard";
import { getClanWar } from "@/lib/api";

export const metadata = { title: "클랜대전 · LFTALL" };

// 클랜장·운영진 전용 — 클랜이 없으면 서버가 404 (TODO: 클랜 만들기 안내로 대체)
export default async function ClanWarPage() {
  const data = await getClanWar(null);
  return (
    <>
      <ClanWarBoard data={data} />
    </>
  );
}
