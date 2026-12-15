import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { PostingForm } from "@/components/postings/PostingForm";
import { PostingCopyForm } from "@/components/postings/PostingEditor";
import { ApiError, auth, orgs, OrgSummary, postings as postingsApi, USE_MOCK } from "@/lib/api";
import { mockPostings } from "@/lib/mock-data";
import { mockOrg } from "@/lib/mock-org";
import { mockPostingDetail } from "@/lib/mock-posting-detail";
import { JobPosting, JobPostingDetail } from "@/lib/types";

export async function generateMetadata() {
  const t = await getTranslations("postingForm.newPage");
  return { title: t("metaTitle") };
}

// ORG 권한 전용 화면입니다. 로그인 쿠키가 없으면 middleware.ts 가 먼저 /login 으로 보냅니다.
// 서버 모드: 쿠키가 만료됐으면 로그인으로, 구단 계정이 아니면 구단 계정 만들기로 보냅니다.
async function myOrg(): Promise<OrgSummary> {
  if (USE_MOCK) return mockOrg;
  const locale = (await getLocale()) as Locale;
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/postings/new", locale))}`, locale));
    throw e;
  });
  if (who.role !== "ORG") redirect(localePath("/me/org/new", locale));
  const org = await orgs.me("");
  // 구단 정보(활동 지역 등)를 아직 저장 안 했으면 공고 대신 구단 정보 작성으로 — 서버도 409 ORG_PROFILE_REQUIRED (#182)
  if (org.region === "") redirect(localePath("/me/org/new", locale));
  // 운영팀이 숨긴 구단은 새 공고 409 ORG_HIDDEN — 사유가 보이는 구단 관리로 (#184)
  if (org.hidden) redirect(localePath("/me/org", locale));
  return org;
}

/** ?from=<공고 id> — 복제할 원본. 내 구단 공고가 아니거나 못 불러오면 빈 폼으로 */
async function copySource(from: string | undefined, orgId: string): Promise<JobPosting | JobPostingDetail | null> {
  if (!from) return null;
  if (USE_MOCK) {
    return from === mockPostingDetail.postingId ? mockPostingDetail : mockPostings.find((p) => p.postingId === from) ?? null;
  }
  const p = await postingsApi.get(from).catch(() => null);
  return p && p.org.orgId === orgId ? p : null;
}

export default async function NewPostingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const from = (await searchParams).from;
  const org = await myOrg();
  const orgName = org.name;
  const t = await getTranslations("postingForm.newPage");
  const source = await copySource(Array.isArray(from) ? from[0] : from, org.orgId);
  return (
    <>
      <FormTitleBand>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
            <p className="mt-1.5 text-[15px] text-dim">{t("lead")}</p>
          </div>
          <span
            className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-hair px-3 py-2 text-[13px] text-dim"
            style={GLASS_BG}
          >
            {t("author")} · <strong className="text-ink">{orgName}</strong>
          </span>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
        {source ? (
          <PostingCopyForm posting={source} orgName={orgName} orgGames={org.gameTitles} org={org} />
        ) : (
          <PostingForm orgName={orgName} orgGames={org.gameTitles} org={org} />
        )}
      </main>
    </>
  );
}
