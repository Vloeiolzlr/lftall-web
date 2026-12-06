import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { formatDay } from "@/i18n/format";
import { FormTitleBand } from "@/components/FormTitleBand";
import { PostingEditor } from "@/components/postings/PostingEditor";
import { ApiError, auth, orgs, postings as postingsApi, USE_MOCK } from "@/lib/api";
import { mockPostings } from "@/lib/mock-data";
import { mockPostingDetail } from "@/lib/mock-posting-detail";
import { dayOf } from "@/lib/postings";
import { JobPosting, JobPostingDetail } from "@/lib/types";

export async function generateMetadata() {
  const t = await getTranslations("postingForm.editPage");
  return { title: t("metaTitle") };
}

/** 서버 모드: GET /api/postings/{id} 로 상세(sections · 연락처 포함)를 받고, 올린 구단이 아니면 404 */
async function loadOwnPosting(id: string): Promise<JobPostingDetail> {
  const locale = (await getLocale()) as Locale;
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath(`/postings/${id}/edit`, locale))}`, locale));
    throw e;
  });
  if (who.role !== "ORG") notFound();
  const [posting, org] = await Promise.all([
    postingsApi.get(id).catch((e: unknown) => {
      if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
      throw e;
    }),
    orgs.me(""),
  ]);
  if (posting.org.orgId !== org.orgId) notFound();
  return posting;
}

// ORG 소유자 전용 화면입니다.
export default async function EditPostingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // 목업: 상세 목업이 있는 공고는 sections 까지 채워진 쪽을 씁니다
  let posting: JobPosting | JobPostingDetail | undefined;
  if (USE_MOCK) {
    posting = id === mockPostingDetail.postingId ? mockPostingDetail : mockPostings.find((p) => p.postingId === id);
  } else {
    posting = await loadOwnPosting(id);
  }
  if (!posting) notFound();
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("postingForm.editPage");

  return (
    <>
      <FormTitleBand>
        <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
          <Link href="/me/org" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
            {t("crumb")}
          </Link>
          <span>›</span>
          <span className="truncate text-ink">{posting.title}</span>
        </nav>
        <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
        <p className="mt-1.5 text-[15px] text-dim">
          {posting.org.name} · {locale === "en" ? t("posted", { date: formatDay(posting.createdAt, locale) }) : `${dayOf(posting.createdAt)} 등록`}
        </p>
      </FormTitleBand>

      {/* 모집 상태 · 공고 보기 · 마감/다시 모집 · 삭제는 폼 상태와 묶여 있어 본문 첫 카드에 둡니다 */}
      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
        <PostingEditor posting={posting} />
      </main>
    </>
  );
}
