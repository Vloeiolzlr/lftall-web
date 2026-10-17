import { notFound, redirect } from "next/navigation";
import { OrgProfileView, OrgViewer } from "@/components/orgs/OrgProfileView";
import { ApiError, USE_MOCK, auth, orgs } from "@/lib/api";
import { mockOrgProfile, mockOrgPostings } from "@/lib/mock-org-profile";
import { JobPosting, OrgProfile } from "@/lib/types";
import { joinDot, pageMeta, snippet } from "@/lib/seo";
import type { Metadata } from "next";

/** 검색 · 공유 미리보기 — 구단 이름 · 게임 · 프로/아마추어 · 지역 · 소개. 디스코드 · 이메일은 넣지 않아요 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (id === "me") return { title: "내 구단 · LFTALL", robots: { index: false } };
  // 화면 본문과 같은 요청이라 Next 가 한 번만 부릅니다
  const o = USE_MOCK ? (id === mockOrgProfile.orgId ? mockOrgProfile : null) : await orgs.get(id).catch(() => null);
  if (!o) return { title: "구단 프로필 · LFTALL" };
  return pageMeta({
    title: `${o.name} · 구단 · LFTALL`,
    description: joinDot(o.gameTitle, o.level === "PRO" ? "프로" : "아마추어", o.region, snippet(o.intro, 100)),
    path: `/orgs/${o.orgId}`,
    image: o.logoUrl,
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
      if (!who) redirect("/login?next=/orgs/me");
      if (!myOrgId) notFound();
      redirect(`/orgs/${myOrgId}`);
    }

    try {
      [org, postings] = await Promise.all([orgs.get(id), orgs.postings(id)]);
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
