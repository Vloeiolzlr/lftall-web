"use client";

import "./globals.css";
import { useErrorPage } from "@/lib/error-page";
import { ThemeSync } from "@/components/ThemeSync";

// 레이아웃(헤더 · 상단 띠)까지 그리지 못할 때 마지막으로 나오는 화면 (8-6).
// layout.tsx 를 대신하므로 <html> · <body> 를 직접 그리고, 글꼴 없이 기본 모양만 씁니다.
// 다크모드는 저장된 테마를 따라요 — 여기선 ThemeScript 가 실행되지 않아 ThemeSync 로 붙여요 (#190).
// 언어 설정(next-intl)도 layout 에 있어서 여기선 못 써요 — 한국어 아래에 영어를 같이 적어요 (L-3a #139).
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useErrorPage(error, "GLOBAL");
  return (
    <html lang="ko">
      {/* layout.tsx 의 메타가 없으니 제목 · noindex 를 직접 둡니다 — 검색 결과에 이 화면이 저장되지 않게 (#95) */}
      <head>
        <title>잠시 연결이 불안정해요 · Connection problem · LFTALL</title>
        <meta name="robots" content="noindex" />
      </head>
      <body className="flex min-h-screen items-center justify-center bg-bg px-6 font-sans text-ink">
        <ThemeSync />
        <main className="w-full max-w-[520px] text-center">
          <div className="text-[22px] font-black tracking-[-0.03em]">
            LFT <span className="text-accent">|</span> <span className="font-light">ALL</span>
          </div>
          <h1 className="mt-6 text-[28px] font-extrabold tracking-[-0.03em]">잠시 연결이 불안정해요</h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-dim">
            서버를 점검하거나 다시 켜는 중일 수 있어요. 잠시 뒤 다시 시도해 주세요.
          </p>
          <p lang="en" className="mt-4 text-[15px] leading-[1.7] text-dim">
            We&apos;re having trouble connecting. The server may be under maintenance or restarting. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-8 inline-flex h-12 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-bold text-accent-fill-ink"
          >
            다시 시도 · Try again
          </button>
        </main>
      </body>
    </html>
  );
}
