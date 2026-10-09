import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { PostingForm } from "@/components/postings/PostingForm";

export const metadata = { title: "공고 등록 · LFTALL" };

// ORG 권한 전용 화면입니다.
// TODO: 세션 role !== "ORG" 이면 /login 으로 리다이렉트 (미들웨어 또는 서버에서 판정)
export default function NewPostingPage() {
  return (
    <>
      <FormTitleBand>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
              ORG 권한
            </span>
            <h1 className="mt-3 text-[32px] font-extrabold tracking-tighter text-ink">공고 등록</h1>
            <p className="mt-1.5 text-[15px] text-dim">게임과 포지션을 명시하면 선수 검색에 정확히 걸립니다.</p>
          </div>
          {/* TODO: 세션의 구단명 */}
          <span
            className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-hair px-3 py-2 text-[13px] text-dim"
            style={GLASS_BG}
          >
            작성자 · <strong className="text-ink">T1 Overwatch</strong>
          </span>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-6 pb-24 pt-7">
        <PostingForm />
      </main>
    </>
  );
}
