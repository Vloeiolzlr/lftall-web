import { RecruitForm } from "@/components/clans/RecruitForm";
import { getRecruitClan } from "@/lib/api";

export const metadata = { title: "클랜원 모집 글 쓰기 · LFTALL" };

// 클랜장 · 운영진만 — 로그인 안 했으면 middleware 가 /login 으로 (클랜이 없으면 서버가 404)
export default async function RecruitNewPage() {
  const clan = await getRecruitClan(null);
  return <RecruitForm clan={clan} />;
}
