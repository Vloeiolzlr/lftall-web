import { MyPosting, OrgPostingsBoard } from "@/components/me/OrgPostingsBoard";
import { OrgSummary, USE_MOCK, orgs } from "@/lib/api";
import { mockMyPostings, mockOrg } from "@/lib/mock-org";

export const metadata = { title: "구단 관리 · LFTALL" };

// ORG 권한 전용 화면입니다.
// TODO: 세션 role !== "ORG" 이면 /login 으로 리다이렉트하고, 토큰을 orgs.me / orgs.myPostings 에 넘기세요.
export default async function OrgPage() {
  let org: OrgSummary;
  let postings: MyPosting[];

  if (USE_MOCK) {
    org = mockOrg;
    postings = mockMyPostings;
  } else {
    const token = ""; // TODO: 서버 세션에서 accessToken
    org = await orgs.me(token);
    postings = (await orgs.myPostings(token)) as MyPosting[];
  }

  return (
    <>
      {/* 제목 띠 · 본문 폭은 OrgPostingsBoard 가 그립니다 */}
      <OrgPostingsBoard org={org} postings={postings} />
    </>
  );
}
