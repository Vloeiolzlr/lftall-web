"use client";

import { useLocale, useTranslations } from "next-intl";
import { EN_PUBLIC, LOCALE_COOKIE, localePath, type Locale } from "@/i18n/config";
import { usePlainPathname } from "@/i18n/navigation";
import { updateMyLocale } from "@/lib/api";
import { readSession } from "@/lib/session";

// 한국어 / English 바꾸기 (L-1, #133) — 고른 언어는 쿠키에 1년 기억해서 다음 방문에도 그 언어로 열려요.
// 공개 전(EN_PUBLIC=false)에는 운영 화면에 안 보이고, 로컬 개발(next dev)에서만 보여요.
// 로그인한 회원이면 알림 · 디스코드 DM · 이메일 언어도 같이 바꿔요 (#147). 저장이 실패해도 화면 언어는 바뀌어요.
export function LanguageSwitch() {
  const locale = useLocale() as Locale;
  const path = usePlainPathname();
  const t = useTranslations("common");
  if (!EN_PUBLIC && process.env.NODE_ENV === "production") return null;

  const go = async (to: Locale) => {
    if (to === locale) return;
    const session = readSession();
    if (session && session.role !== "ADMIN") {
      await updateMyLocale(session.accessToken || null, to).catch(() => {});
    }
    document.cookie = `${LOCALE_COOKIE}=${to}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    // 화면 전체를 그 언어로 다시 그려야 해서 새로 불러옵니다
    window.location.assign(localePath(path, to) + window.location.search);
  };

  return (
    <div role="group" aria-label={t("language")} className="inline-flex items-center gap-1 text-[13px]">
      {(["ko", "en"] as const).map((l, i) => (
        <span key={l} className="inline-flex items-center gap-1">
          {i > 0 && <span aria-hidden className="text-dim">·</span>}
          <button
            type="button"
            lang={l}
            aria-pressed={l === locale}
            onClick={() => go(l)}
            className={l === locale ? "font-semibold text-ink" : "text-dim transition-colors duration-200 ease-lfall hover:text-ink"}
          >
            {l === "ko" ? t("korean") : t("english")}
          </button>
        </span>
      ))}
    </div>
  );
}
