import { FormTitleBand } from "@/components/FormTitleBand";
import { ClanOnboardingForm } from "@/components/me/ClanOnboardingForm";

export const metadata = { title: "팀 등록 · LFTALL" };

const RESULTS = ["pass", "fewMembers", "notAdmin"] as const;

// 팀 등록 — 유형(구단 / 클랜)을 고르고, 클랜이면 디스코드 서버 인증까지 이 화면에서 진행합니다.
// 구단을 고르면 /me/org/new 로 넘어갑니다.
// 목업: /me/clan/new?discord=fewMembers | notAdmin 으로 인증 실패 화면을 볼 수 있습니다.
// TODO: 세션이 없으면 /login?next=/me/clan/new 로, 이미 팀이 있으면 해당 관리 화면으로 보내세요.
export default async function NewClanPage({ searchParams }: { searchParams: Promise<{ discord?: string }> }) {
  const { discord } = await searchParams;
  const mock = RESULTS.find((r) => r === discord);
  return (
    <>
      <FormTitleBand>
        <h1 className="text-[32px] font-extrabold tracking-tighter text-ink">팀 등록</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-dim">구단·클랜을 등록하면 공고를 올리고 선수를 모을 수 있어요.</p>
      </FormTitleBand>
      <main className="mx-auto w-full max-w-[1280px] px-6 pb-24 pt-7">
        <ClanOnboardingForm mockDiscord={mock} />
      </main>
    </>
  );
}
