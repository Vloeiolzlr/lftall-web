import { ClanList } from "@/components/clans/ClanList";
import { getClanList, getMyClanRole, getRecruits } from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import { sortFromParam, sortParam } from "@/lib/list-sort";
import { RawSearchParams } from "@/lib/postings";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

// 문구는 messages/*.json 의 "recruits" (L-2b 영어 버전, #137)
export async function generateMetadata() {
  const t = await getTranslations("recruits");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/clans/recruit", locale: (await getLocale()) as Locale });
}

export default async function ClanRecruitPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  // 정렬은 주소 ?sort=popular (#129) — 최신순 · 인기순 두 가지
  const sort = sortFromParam((await searchParams).sort) === "popular" ? "popular" : "default";
  const [clans, recruits, role] = await Promise.all([getClanList(), getRecruits(sortParam(sort)), getMyClanRole(null)]);
  // 모집 글 쓰기는 클랜장 · 운영진만 (서버도 403)
  return <ClanList clans={clans} page="recruit" recruits={recruits} recruitSort={sort} canWrite={role === "LEADER" || role === "STAFF"} />;
}
