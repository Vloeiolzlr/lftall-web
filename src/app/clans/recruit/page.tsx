import { ClanList } from "@/components/clans/ClanList";
import { getClanList, getMyClanRole, getRecruits } from "@/lib/api";

export const metadata = { title: "클랜원 모집 · LFTALL" };

export default async function ClanRecruitPage() {
  const [clans, recruits, role] = await Promise.all([getClanList(), getRecruits(), getMyClanRole(null)]);
  // 모집 글 쓰기는 클랜장 · 운영진만 (서버도 403)
  return <ClanList clans={clans} page="recruit" recruits={recruits} canWrite={role === "LEADER" || role === "STAFF"} />;
}
