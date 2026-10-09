import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeScript } from "@/components/ThemeScript";
import { Footer } from "@/components/Footer";
import { HideOnAdmin } from "@/components/HideOnAdmin";
import { Header } from "@/components/Header";
import { NoticeBar } from "@/components/notices/NoticeBar";
import { getPinnedNotice } from "@/lib/api";

// Pretendard 를 우리 서버에서 직접 내려줍니다 (빌드 때 해시 파일명 + <link rel="preload"> 자동 삽입).
// CDN dynamic-subset 은 글자 범위별 조각 파일(~90개)을 화면에 나온 글자에 맞춰 그때그때 받아서,
// 첫 화면이 시스템 폰트로 그려졌다가 늦게 바뀌는 현상(FOUT)이 생깁니다.
// 파일: src/app/fonts/PretendardVariable.woff2 (README 참고)
const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  weight: "45 920",
  display: "swap",
  preload: true,
  variable: "--font-pretendard",
  // 대체 폰트 크기를 Pretendard 에 맞춰 바뀔 때 글자가 덜 출렁이게 합니다
  adjustFontFallback: "Arial",
  fallback: ["-apple-system", "Malgun Gothic", "Apple SD Gothic Neo", "sans-serif"],
});

export const metadata: Metadata = {
  title: "LFTALL — 프로게이머 채용 플랫폼",
  description: "게임 타이틀·포지션·티어로 선수와 구단을 잇는 e스포츠 채용 플랫폼",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pinned = await getPinnedNotice().catch(() => null);
  return (
    <html lang="ko" suppressHydrationWarning className={pretendard.variable}>
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-screen flex-col font-sans">
        {/* 사이트 상단 띠 — 헤더 위 한 줄 (관리자 화면에서는 숨김) */}
        <NoticeBar notice={pinned} />
        {/* 헤더는 레이아웃에 한 번만 둡니다 — 페이지를 옮겨도 다시 그려지지 않아 흔들리지 않아요 */}
        <HideOnAdmin>
          <Header />
        </HideOnAdmin>
        <div className="flex-1">{children}</div>
        {/* 관리자(/admin)는 자체 셸을 써서 푸터를 숨깁니다 */}
        <HideOnAdmin>
          <Footer />
        </HideOnAdmin>
      </body>
    </html>
  );
}
