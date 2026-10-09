import Link from "next/link";
import { notFound } from "next/navigation";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { ApplicantsBoard } from "@/components/me/ApplicantsBoard";
import { mockApplications } from "@/lib/applications";
import { mockPostings } from "@/lib/mock-data";
import { ddayLabel } from "@/lib/postings";

export const metadata = { title: "지원자 목록 · LFTALL" };

// 공고를 올린 구단(ORG)만 볼 수 있는 화면입니다.
// TODO: 세션 orgId !== posting.org.orgId 이면 404 — 서버가 403 을 주면 notFound() 로 처리하세요.
//       실서비스: GET /api/org/postings/{id} + GET /api/org/postings/{id}/applications (api.ts › getPostingApplications)
export default async function ApplicantsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const posting = mockPostings.find((p) => p.postingId === id);
  if (!posting) notFound();

  const applications = mockApplications[id] ?? [];
  const dday = ddayLabel(posting);
  const tags = [
    posting.level === "PRO" ? "프로" : "아마추어",
    posting.gameTitle,
    posting.position,
    posting.requiredTier ? `${posting.requiredTier} 이상` : null,
  ].filter(Boolean) as string[];
  const glassBtn =
    "inline-flex h-11 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill";

  return (
    <>
      <FormTitleBand>
        <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
          <Link href="/me/org" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
            구단 관리
          </Link>
          <span>›</span>
          <span className="truncate text-ink">{posting.title}</span>
        </nav>
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
              ORG 권한
            </span>
            <h1 className="mt-3 text-[32px] font-extrabold tracking-tighter text-ink">지원자 목록</h1>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center rounded-badge border border-hair px-2.5 py-1 text-[13px] font-semibold text-dim" style={GLASS_BG}>
                  {t}
                </span>
              ))}
              <span
                className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-bold ${
                  dday.tone === "urgent" ? "bg-danger-soft text-danger" : "border border-hair bg-surface-2 text-dim"
                }`}
              >
                {dday.label}
              </span>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap gap-2.5">
            <Link href={`/postings/${posting.postingId}`} className={glassBtn} style={GLASS_BG}>
              공고 보기
            </Link>
            <Link href={`/postings/${posting.postingId}/edit`} className={glassBtn} style={GLASS_BG}>
              공고 수정
            </Link>
          </div>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-6 pb-24 pt-6">
        <ApplicantsBoard posting={posting} applications={applications} />
      </main>
    </>
  );
}
