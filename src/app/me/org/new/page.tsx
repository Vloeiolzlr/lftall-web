import Link from "next/link";
import { redirect } from "next/navigation";
import { FormTitleBand } from "@/components/FormTitleBand";
import { OrgOnboardingForm, OrgFormValues } from "@/components/me/OrgOnboardingForm";
import { ApiError, USE_MOCK, auth, orgs } from "@/lib/api";
import { GAMES } from "@/lib/postings";
import { GameTitle } from "@/lib/types";

export const metadata = { title: "구단 계정 만들기 · LFTALL" };

/**
 * 가입(/signup) 에서 ORG 를 고르면 이 화면으로 이어집니다.
 * 서버 모드: 쿠키가 만료됐으면 로그인으로 · 이미 등록한 구단이면 구단 관리로 ·
 * 구단 계정이 아니면(선수 · 관리자) 폼 대신 안내 — 선수 계정을 구단으로 바꾸는 건 서버가 막습니다(403 NOT_ORG).
 * 가입 때 적은 구단명 · 종목은 폼에 미리 채웁니다.
 */
async function prepare(): Promise<{ notOrg: true } | { notOrg: false; initial?: OrgFormValues }> {
  if (USE_MOCK) return { notOrg: false };
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect("/login?next=/me/org/new");
    throw e;
  });
  if (who.role !== "ORG") return { notOrg: true };

  const org = await orgs.me("");
  // 활동 지역은 등록할 때 꼭 넣는 값 — 있으면 이미 등록을 마친 구단
  if (org.region !== "") redirect("/me/org");
  const first = org.gameTitles[0] as GameTitle | undefined;
  return {
    notOrg: false,
    initial: {
      name: org.name,
      level: "PRO",
      game: first && GAMES.includes(first) ? first : "all",
      league: "TIER1",
      region: "all",
      founded: "",
      intro: "",
      discord: "",
      email: "",
      links: [{ id: 1, kind: "X", url: "" }],
      verify: "LATER",
      verifyRef: "",
    },
  };
}

export default async function NewOrgPage() {
  const ready = await prepare();

  return (
    <>
      <FormTitleBand>
          <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            구단 전환
          </span>
          <h1 className="mt-3 text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">구단 계정 만들기</h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-dim">
            구단 정보를 등록하면 공고를 올릴 수 있습니다. 인증은 선택이지만, 인증 배지가 있으면 지원율이 크게
            올라갑니다.
          </p>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
        {ready.notOrg ? (
          <section className="max-w-[640px] rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="text-[17px] font-bold tracking-tight text-ink">구단 계정으로 로그인해 주세요</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-dim">
              지금 계정은 선수 계정이라 구단을 등록할 수 없어요. 구단은 구단 계정으로 따로 가입한 뒤 등록할 수 있습니다.
            </p>
            <Link
              href="/signup"
              className="mt-4 inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            >
              구단 계정으로 가입하기
            </Link>
          </section>
        ) : (
          <OrgOnboardingForm initial={ready.initial} />
        )}
      </main>
    </>
  );
}
