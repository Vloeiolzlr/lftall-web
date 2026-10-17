"use client";

import "./globals.css";

// 레이아웃(헤더 · 상단 띠)까지 그리지 못할 때 마지막으로 나오는 화면 (8-6).
// layout.tsx 를 대신하므로 <html> · <body> 를 직접 그리고, 글꼴 · 다크모드 없이 기본 모양만 씁니다.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ko">
      <body className="flex min-h-screen items-center justify-center bg-bg px-6 font-sans text-ink">
        <main className="w-full max-w-[520px] text-center">
          <div className="text-[22px] font-black tracking-[-0.03em]">
            LFT <span className="text-accent">|</span> <span className="font-light">ALL</span>
          </div>
          <h1 className="mt-6 text-[28px] font-extrabold tracking-[-0.03em]">잠시 연결이 불안정해요</h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-dim">
            서버를 점검하거나 다시 켜는 중일 수 있어요. 잠시 뒤 다시 시도해 주세요.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-8 inline-flex h-12 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-bold text-accent-fill-ink"
          >
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
