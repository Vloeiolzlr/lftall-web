import { redirect } from "next/navigation";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { PostingForm } from "@/components/postings/PostingForm";
import { ApiError, auth, orgs, USE_MOCK } from "@/lib/api";
import { mockOrg } from "@/lib/mock-org";

export const metadata = { title: "공고 등록 · LFTALL" };

// ORG 권한 전용 화면입니다. 로그인 쿠키가 없으면 middleware.ts 가 먼저 /login 으로 보냅니다.
// 서버 모드: 쿠키가 만료됐으면 로그인으로, 구단 계정이 아니면 구단 계정 만들기로 보냅니다.
async function myOrgName(): Promise<string> {
  if (USE_MOCK) return mockOrg.name;
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect("/login?next=/postings/new");
    throw e;
  });
  if (who.role !== "ORG") redirect("/me/org/new");
  return (await orgs.me("")).name;
}

export default async function NewPostingPage() {
  const orgName = await myOrgName();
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
          <span
            className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-hair px-3 py-2 text-[13px] text-dim"
            style={GLASS_BG}
          >
            작성자 · <strong className="text-ink">{orgName}</strong>
          </span>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-6 pb-24 pt-7">
        <PostingForm orgName={orgName} />
      </main>
    </>
  );
}
