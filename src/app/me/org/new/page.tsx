import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { FormTitleBand } from "@/components/FormTitleBand";
import { OrgOnboardingForm, OrgFormValues } from "@/components/me/OrgOnboardingForm";
import { ApiError, USE_MOCK, auth, orgs } from "@/lib/api";
import { GAMES } from "@/lib/postings";
import { GameTitle } from "@/lib/types";

export async function generateMetadata() {
  const t = await getTranslations("orgForm.newPage");
  return { title: t("metaTitle") };
}

/**
 * 가입(/signup) 에서 ORG 를 고르면 이 화면으로 이어집니다.
 * 서버 모드: 쿠키가 만료됐으면 로그인으로 · 이미 등록한 구단이면 구단 관리로 ·
 * 구단 계정이 아니면(선수 · 관리자) 폼 대신 안내 — 선수 계정을 구단으로 바꾸는 건 서버가 막습니다(403 NOT_ORG).
 * 가입 때 적은 구단명 · 종목은 폼에 미리 채웁니다.
 */
async function prepare(): Promise<{ notOrg: true } | { notOrg: false; initial?: OrgFormValues }> {
  if (USE_MOCK) return { notOrg: false };
  const locale = (await getLocale()) as Locale;
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/me/org/new", locale))}`, locale));
    throw e;
  });
  if (who.role !== "ORG") return { notOrg: true };

  const org = await orgs.me("");
  // 활동 지역은 등록할 때 꼭 넣는 값 — 있으면 이미 등록을 마친 구단
  if (org.region !== "") redirect(localePath("/me/org", locale));
  // 예전 가입은 구단 이름이 이메일 @ 앞부분으로 들어갔어요 — 그대로 공개되지 않게 비워 두고 직접 적게 함 (#182)
  const emailId = (who.user.email ?? "").split("@")[0];
  return {
    notOrg: false,
    initial: {
      name: emailId && org.name === emailId ? "" : org.name,
      level: "PRO",
      // 가입할 때 고른 종목 전부 (#105)
      games: (org.gameTitles as GameTitle[]).filter((g) => GAMES.includes(g)),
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
  const t = await getTranslations("orgForm.newPage");

  return (
    <>
      <FormTitleBand>
          <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            {t("badge")}
          </span>
          <h1 className="mt-3 text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-dim">{t("lead")}</p>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
        {ready.notOrg ? (
          <section className="max-w-[640px] rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("notOrgTitle")}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-dim">
              {t("notOrgBody")}
            </p>
            <Link
              href="/signup"
              className="mt-4 inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            >
              {t("notOrgCta")}
            </Link>
          </section>
        ) : (
          <OrgOnboardingForm initial={ready.initial} />
        )}
      </main>
    </>
  );
}
