"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useErrorPage } from "@/lib/error-page";

// 화면을 그리다 서버 API 가 응답하지 않을 때 (서버 재시작 · 점검 · 잠깐 끊김) 흰 오류 화면 대신 표시됩니다 (8-6).
// 헤더 · 푸터는 layout.tsx 그대로 남고, 이 부분만 바뀝니다. 모양은 not-found.tsx 와 같은 구성.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // 검색에 저장되지 않게 noindex · 배포 직후 JS 조각 에러면 한 번 새로고침 (#95) · 그 밖은 관리자 디스코드로 보고
  useErrorPage(error, "PAGE");
  const t = useTranslations("errorPage");

  return (
    <main className="relative flex flex-1 items-center overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(50% 90% at 12% 10%, color-mix(in srgb, var(--accent-fill) 22%, transparent), transparent 70%), radial-gradient(45% 80% at 88% 90%, color-mix(in srgb, var(--accent-fill) 14%, transparent), transparent 70%)",
        }}
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-6 pb-28 pt-[88px]">
        <div role="img" aria-label={t("errAria")} className="nf-in flex items-center gap-[22px] leading-none">
          <span className="tabular text-[132px] font-black tracking-[-0.06em] text-ink">50</span>
          <span className="nf-bar h-[104px] w-1.5 rounded-sm bg-accent-fill" />
          <span className="tabular text-[132px] font-extralight tracking-[-0.04em] text-ink">3</span>
        </div>

        <h1 className="nf-in mt-8 text-[32px] font-extrabold tracking-[-0.03em] text-ink [animation-delay:120ms]">
          {t("errTitle")}
        </h1>
        <p className="nf-in mt-3 max-w-[520px] text-[15px] leading-[1.7] text-dim [animation-delay:200ms] [text-wrap:pretty]">
          {t("errBody")}
        </p>

        <div className="nf-in mt-8 flex flex-wrap gap-3 [animation-delay:280ms]">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-12 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            style={{
              boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 28px color-mix(in srgb, var(--accent-fill) 35%, transparent)",
            }}
          >
            {t("retry")}
          </button>
          <Link
            href="/"
            className="inline-flex h-12 items-center rounded-control border border-hair px-[22px] text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            {t("home")}
          </Link>
        </div>
      </div>
    </main>
  );
}
