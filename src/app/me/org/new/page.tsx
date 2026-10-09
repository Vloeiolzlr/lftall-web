import { FormTitleBand } from "@/components/FormTitleBand";
import { OrgOnboardingForm } from "@/components/me/OrgOnboardingForm";

export const metadata = { title: "구단 계정 만들기 · LFTALL" };

// 가입(/signup) 에서 ORG 를 고르면 이 화면으로 이어집니다.
// TODO: 세션이 없으면 /login?next=/me/org/new 로, 이미 구단이 있으면 /me/org 로 보내세요.
export default function NewOrgPage() {
  return (
    <>
      <FormTitleBand>
          <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            구단 전환
          </span>
          <h1 className="mt-3 text-[32px] font-extrabold tracking-tighter text-ink">구단 계정 만들기</h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-dim">
            구단 정보를 등록하면 공고를 올릴 수 있습니다. 인증은 선택이지만, 인증 배지가 있으면 지원율이 크게
            올라갑니다.
          </p>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-6 pb-24 pt-7">
        <OrgOnboardingForm />
      </main>
    </>
  );
}
