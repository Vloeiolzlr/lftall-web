import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { MyPosting, OrgPostingsBoard } from "@/components/me/OrgPostingsBoard";
import { ApiError, OrgSummary, USE_MOCK, auth, orgs } from "@/lib/api";
import { mockMyPostings, mockOrg } from "@/lib/mock-org";

export async function generateMetadata() {
  const t = await getTranslations("orgPostings");
  return { title: t("metaTitle") };
}

// ORG 권한 전용 화면입니다. 로그인 쿠키가 없으면 middleware.ts 가 먼저 /login 으로 보냅니다.
// 서버 모드: 서버 화면이라 토큰 대신 로그인 쿠키가 넘어갑니다 (api.ts › request)
export default async function OrgPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = (await getLocale()) as Locale;
  let org: OrgSummary;
  let postings: MyPosting[];

  if (USE_MOCK) {
    // 목업: ?hidden=1 이면 운영팀이 숨긴 구단 화면 (#184)
    org = (await searchParams).hidden === "1" ? { ...mockOrg, hidden: true, hiddenReason: "구단 이름이 이메일 아이디예요" } : mockOrg;
    postings = mockMyPostings;
  } else {
    // 쿠키가 만료됐으면 로그인으로, 구단 계정이 아니면 구단 계정 만들기로
    const who = await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/me/org", locale))}`, locale));
      throw e;
    });
    if (who.role !== "ORG") redirect(localePath("/me/org/new", locale));
    [org, postings] = await Promise.all([
      orgs.me(""),
      orgs.myPostings("") as Promise<MyPosting[]>,
    ]);
    // 가입만 하고 구단 등록(활동 지역 등)을 아직 안 했으면 등록 화면으로
    if (org.region === "") redirect(localePath("/me/org/new", locale));
  }

  return (
    <>
      {/* 제목 띠 · 본문 폭은 OrgPostingsBoard 가 그립니다 */}
      <OrgPostingsBoard org={org} postings={postings} />
    </>
  );
}
