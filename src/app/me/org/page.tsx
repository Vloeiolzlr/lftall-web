import { redirect } from "next/navigation";
import { MyPosting, OrgPostingsBoard } from "@/components/me/OrgPostingsBoard";
import { ApiError, OrgSummary, USE_MOCK, auth, orgs } from "@/lib/api";
import { mockMyPostings, mockOrg } from "@/lib/mock-org";

export const metadata = { title: "구단 관리 · LFTALL" };

// ORG 권한 전용 화면입니다. 로그인 쿠키가 없으면 middleware.ts 가 먼저 /login 으로 보냅니다.
// 서버 모드: 서버 화면이라 토큰 대신 로그인 쿠키가 넘어갑니다 (api.ts › request)
export default async function OrgPage() {
  let org: OrgSummary;
  let postings: MyPosting[];

  if (USE_MOCK) {
    org = mockOrg;
    postings = mockMyPostings;
  } else {
    // 쿠키가 만료됐으면 로그인으로, 구단 계정이 아니면 구단 계정 만들기로
    const who = await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect("/login?next=/me/org");
      throw e;
    });
    if (who.role !== "ORG") redirect("/me/org/new");
    [org, postings] = await Promise.all([
      orgs.me(""),
      orgs.myPostings("") as Promise<MyPosting[]>,
    ]);
    // 가입만 하고 구단 등록(활동 지역 등)을 아직 안 했으면 등록 화면으로
    if (org.region === "") redirect("/me/org/new");
  }

  return (
    <>
      {/* 제목 띠 · 본문 폭은 OrgPostingsBoard 가 그립니다 */}
      <OrgPostingsBoard org={org} postings={postings} />
    </>
  );
}
