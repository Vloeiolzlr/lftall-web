import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { ApiError, USE_MOCK, auth } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { AuthForm } from "@/components/auth/AuthForm";
import { glow } from "@/lib/home";

// /login 과 /signup 이 공유하는 인증 화면 셸입니다.
// 헤더~푸터 사이 전체를 accent 글로우 띠로 깔고, 왼쪽에 워드마크·소개, 오른쪽에 폼 카드를 둡니다.
// 왼쪽 소개는 처음 열릴 때 한 번 왼쪽에서 차례로 밀려 들어옵니다(로그인↔회원가입 전환 때는 다시 재생하지 않음).
const slideIn = (ms: number) => ({ animation: `lf-slide-in .45s cubic-bezier(0.4,0,0.2,1) ${ms}ms both` });

/** 이미 로그인했으면 로그인 · 가입 화면 대신 ?next= (같은 사이트 주소만) 또는 역할별 첫 화면으로.
 *  쿠키만 보고 막으면 만료된 쿠키에서 /login ↔ 화면이 맴돌 수 있어서, 서버에 GET /api/auth/me 로 확인합니다.
 *  (session.ts 는 브라우저 전용이라 postLoginPath 와 같은 규칙을 여기 따로 둡니다) */
async function redirectIfLoggedIn(next?: string) {
  if (USE_MOCK) return;
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  });
  if (!who) return;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  const locale = (await getLocale()) as Locale;
  redirect(safe ?? localePath(who.role === "ORG" ? "/me/org" : who.role === "ADMIN" ? "/admin" : "/postings", locale));
}

export async function AuthShell({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  await redirectIfLoggedIn(next);
  const t = await getTranslations("auth");
  return (
    <>
      <div className="relative flex flex-1 flex-col overflow-hidden bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={glow("45% 80% at 10% 0%", "40% 70% at 90% 100%")}
        />
        <main className="relative mx-auto grid w-full max-w-[1280px] items-start gap-14 px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <section className="hidden flex-col gap-7 pt-2 lg:flex">
            <div>
              {/* 1a 스플릿 워드마크 — 40px */}
              <span
                role="img"
                aria-label="LFTALL"
                className="inline-flex items-center gap-3 whitespace-nowrap leading-none text-ink"
                style={slideIn(0)}
              >
                <span className="text-[40px] font-black tracking-[-0.045em]">LFT</span>
                <span aria-hidden className="h-8 w-[3px] rounded-[2px] bg-accent-fill" />
                <span className="text-[40px] font-light tracking-[-0.02em]">ALL</span>
              </span>
              <div className="mt-7" style={slideIn(70)}>
                <Badge tone="accent">{t("shellBadge")}</Badge>
              </div>
              <h1 style={slideIn(140)} className="mt-3.5 text-[44px] font-extrabold leading-[1.18] tracking-tighter text-ink [text-wrap:pretty]">
                {t("shellTitle1")}
                <br />
                {t("shellTitle2")}
              </h1>
              <p style={slideIn(210)} className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-dim [text-wrap:pretty]">
                {t("shellBody")}
              </p>
            </div>
            <div className="grid gap-3">
              <RoleNote delay={300} tone="neutral" label="PLAYER" desc={t("shellPlayer")} />
              <RoleNote delay={370} tone="accent" label="ORG" desc={t("shellOrg")} />
            </div>
          </section>

          <section className="mx-auto w-full max-w-[460px] lg:mx-0">
            {/* AuthForm 이 ?next= 를 읽으므로 Suspense 경계가 필요합니다 */}
            <Suspense
              fallback={
                <div className="h-[520px] rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark" />
              }
            >
              <AuthForm mode={mode} />
            </Suspense>
          </section>
        </main>
      </div>
    </>
  );
}

function RoleNote({
  tone,
  label,
  desc,
  delay,
}: {
  delay: number;
  tone: "neutral" | "accent";
  label: string;
  desc: string;
}) {
  return (
    // 글로우가 비치도록 반투명 바탕
    <div
      className="flex items-start gap-3.5 rounded-card border border-hair p-4"
      style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)", ...slideIn(delay) }}
    >
      <Badge tone={tone} className="tabular flex-none">
        {label}
      </Badge>
      <span className="text-[15px] leading-relaxed text-dim">{desc}</span>
    </div>
  );
}
