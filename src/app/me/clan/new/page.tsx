import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { FormTitleBand } from "@/components/FormTitleBand";
import { ClanOnboardingForm } from "@/components/me/ClanOnboardingForm";
import { ApiError, USE_MOCK, auth, getMyClanRole } from "@/lib/api";

export async function generateMetadata() {
  const t = await getTranslations("clanForm.page");
  return { title: t("metaTitle") };
}

const RESULTS = ["pass", "fewMembers", "notAdmin"] as const;

// 팀 등록 — 유형(구단 / 클랜)을 고르고, 클랜이면 디스코드 서버 인증까지 이 화면에서 진행합니다.
// 구단을 고르면 /me/org/new 로 넘어갑니다.
// 목업: /me/clan/new?discord=fewMembers | notAdmin 으로 인증 실패 화면을 볼 수 있습니다.
// 서버: 로그인 안 했으면 /login 으로 · 구단 계정이면 /me/org/new 로 · 이미 클랜장 · 운영진이면 /me/clan 으로.
//       봇 초대에서 돌아오면 ?discord=invited (또는 ?discord=error&code=…)
export default async function NewClanPage({ searchParams }: { searchParams: Promise<{ discord?: string; code?: string }> }) {
  const { discord, code } = await searchParams;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("clanForm.page");
  const mock = USE_MOCK ? RESULTS.find((r) => r === discord) : undefined;

  let invite: { ok: true } | { ok: false; code: string } | undefined;
  if (!USE_MOCK) {
    const who = await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/me/clan/new", locale))}`, locale));
      throw e;
    });
    if (who.role === "ORG") redirect(localePath("/me/org/new", locale));
    const role = await getMyClanRole(null);
    if (role === "LEADER" || role === "STAFF") redirect(localePath("/me/clan", locale));
    if (discord === "invited") invite = { ok: true };
    else if (discord === "error") invite = { ok: false, code: code ?? "" };
  }

  return (
    <>
      <FormTitleBand>
        <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-dim">{t("desc")}</p>
      </FormTitleBand>
      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
        <ClanOnboardingForm mockDiscord={mock} invite={invite} />
      </main>
    </>
  );
}
