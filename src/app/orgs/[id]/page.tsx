import { notFound, redirect } from "next/navigation";
import { OrgProfileView, OrgViewer } from "@/components/orgs/OrgProfileView";
import { ApiError, USE_MOCK, auth, orgs } from "@/lib/api";
import { mockOrgProfile, mockOrgPostings } from "@/lib/mock-org-profile";
import { JobPosting, OrgProfile } from "@/lib/types";
import { joinDot, pageMeta, snippet } from "@/lib/seo";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";
import { orgAreaLabel } from "@/lib/orgs";

/** 검색 · 공유 미리보기 — 구단 이름 · 게임 · 프로/아마추어 · 지역 · 소개. 디스코드 · 이메일은 넣지 않아요 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // 문구는 messages/*.json 의 "org" (L-2a 영어 버전, #135)
  const t = await getTranslations("org");
  const locale = (await getLocale()) as Locale;
  const L = (v?: string | null) => labelOf(v, locale);
  if (id === "me") return { title: t("metaMine"), robots: { index: false } };
  // 화면 본문과 같은 요청이라 Next 가 한 번만 부릅니다
  const o = USE_MOCK ? (id === mockOrgProfile.orgId ? mockOrgProfile : null) : await orgs.get(id, undefined, { translate: true }).catch(() => null);
  if (!o) return { title: t("metaFallback") };
  return pageMeta({
    title: t("metaTitle", { name: o.name }),
    description: joinDot(L(o.gameTitle), L(o.level === "PRO" ? "프로" : "아마추어"), L(orgAreaLabel(o.region)), snippet(o.intro, 100)),
    path: `/orgs/${o.orgId}`,
    image: o.logoUrl,
    locale,
  });
}

// 서버 모드: GET /api/orgs/{id} + GET /api/orgs/{id}/postings
// 비로그인이면 서버가 discord · email 을 빼고 줍니다. 숨긴 구단은 본인 말고 404.
// 메뉴의 "구단 페이지 보기" 는 /orgs/me 로 옵니다 → 내 진짜 주소로 보냄
export default async function OrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let org: OrgProfile;
  let postings: JobPosting[];
  // 목업은 화면 위 데모 스위치로 보는 사람을 바꿔 봅니다 (viewer 없음)
  let viewer: OrgViewer | undefined;

  if (USE_MOCK) {
    // 목업 단계에서는 o1 만 존재합니다.
    if (id !== mockOrgProfile.orgId && id !== "me") notFound();
    org = mockOrgProfile;
    postings = mockOrgPostings;
  } else {
    // 지금 보는 사람: 401 = 비로그인 · 구단 계정이면 내 구단 id 와 비교
    const who = await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) return null;
      throw e;
    });
    const myOrgId = who?.role === "ORG" ? (await orgs.me("").catch(() => null))?.orgId : undefined;

    if (id === "me") {
      const locale = (await getLocale()) as Locale;
      if (!who) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/orgs/me", locale))}`, locale));
      if (!myOrgId) notFound();
      redirect(localePath(`/orgs/${myOrgId}`, locale));
    }

    try {
      // 보는 화면이라 영어 화면이면 AI 번역본 (#194)
      [org, postings] = await Promise.all([orgs.get(id, undefined, { translate: true }), orgs.postings(id)]);
    } catch (e) {
      // 없는 id · 숨긴 구단 → 404
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
    viewer = !who ? "GUEST" : myOrgId === org.orgId ? "OWNER" : "MEMBER";
  }

  return (
    <>
      <OrgProfileView org={org} postings={postings} viewer={viewer} />
    </>
  );
}
