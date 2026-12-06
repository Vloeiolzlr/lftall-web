import { ClanList } from "@/components/clans/ClanList";
import { getClanList, getMyClanRole, getRecruits } from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import { sortFromParam, sortParam } from "@/lib/list-sort";
import { RawSearchParams } from "@/lib/postings";

export const metadata = pageMeta({
  title: "클랜원 모집 — 옵치 · 발로 · 롤 클랜 구인 · LFTALL",
  description: "오버워치 2 · 발로란트 · 리그 오브 레전드 클랜원 모집 글 모음. 내전 · 클랜대전 · 스크림 · 친목 클랜을 활동과 조건으로 골라 가입하세요.",
  path: "/clans/recruit",
});

export default async function ClanRecruitPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  // 정렬은 주소 ?sort=popular (#129) — 최신순 · 인기순 두 가지
  const sort = sortFromParam((await searchParams).sort) === "popular" ? "popular" : "default";
  const [clans, recruits, role] = await Promise.all([getClanList(), getRecruits(sortParam(sort)), getMyClanRole(null)]);
  // 모집 글 쓰기는 클랜장 · 운영진만 (서버도 403)
  return <ClanList clans={clans} page="recruit" recruits={recruits} recruitSort={sort} canWrite={role === "LEADER" || role === "STAFF"} />;
}
