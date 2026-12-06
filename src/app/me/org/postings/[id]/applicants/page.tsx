import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { ApplicantsBoard } from "@/components/me/ApplicantsBoard";
import { ApiError, getPostingApplications, postings as postingsApi, USE_MOCK } from "@/lib/api";
import { ApplicationItem, mockApplications } from "@/lib/applications";
import { mockPostings } from "@/lib/mock-data";
import { ddayLabel } from "@/lib/postings";
import { JobPosting } from "@/lib/types";

export async function generateMetadata() {
  const t = await getTranslations("applicants.page");
  return { title: t("metaTitle") };
}

/** 서버 모드: GET /api/postings/{id} + GET /api/org/postings/{id}/applications.
 *  쿠키 만료(401)면 로그인으로, 남의 공고(403 NOT_POSTING_OWNER) · 없는 공고(404)면 404 */
async function load(id: string, locale: Locale): Promise<{ posting: JobPosting; applications: ApplicationItem[] }> {
  const fail = (e: unknown): never => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath(`/me/org/postings/${id}/applicants`, locale))}`, locale));
    if (e instanceof ApiError && [400, 403, 404].includes(e.status)) notFound();
    throw e;
  };
  const [posting, applications] = await Promise.all([
    postingsApi.get(id).catch(fail),
    getPostingApplications(null, id).catch(fail),
  ]);
  return { posting, applications };
}

// 공고를 올린 구단(ORG)만 볼 수 있는 화면입니다.
export default async function ApplicantsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("applicants.page");
  const L = (v: string | null | undefined) => labelOf(v, locale);
  let posting: JobPosting | undefined;
  let applications: ApplicationItem[];
  if (USE_MOCK) {
    posting = mockPostings.find((p) => p.postingId === id);
    applications = mockApplications[id] ?? [];
  } else {
    ({ posting, applications } = await load(id, locale));
  }
  if (!posting) notFound();
  const dday = ddayLabel(posting);
  const tags = [
    L(posting.level === "PRO" ? "프로" : "아마추어"),
    L(posting.gameTitle),
    L(posting.position),
    posting.requiredTier ? t("tierMin", { tier: L(posting.requiredTier) }) : null,
  ].filter(Boolean) as string[];
  const glassBtn =
    "inline-flex h-11 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill";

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
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span key={tag} className="inline-flex items-center rounded-badge border border-hair px-2.5 py-1 text-[13px] font-semibold text-dim" style={GLASS_BG}>
                  {tag}
                </span>
              ))}
              <span
                className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-bold ${
                  dday.tone === "urgent" ? "bg-danger-soft text-danger" : "border border-hair bg-surface-2 text-dim"
                }`}
              >
                {L(dday.label)}
              </span>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap gap-2.5 max-sm:w-full max-sm:[&>a]:flex-1 max-sm:[&>a]:justify-center">
            <Link href={`/postings/${posting.postingId}`} className={glassBtn} style={GLASS_BG}>
              {t("viewPosting")}
            </Link>
            <Link href={`/postings/${posting.postingId}/edit`} className={glassBtn} style={GLASS_BG}>
              {t("editPosting")}
            </Link>
          </div>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6">
        <ApplicantsBoard posting={posting} applications={applications} />
      </main>
    </>
  );
}
