import type { Metadata } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "./globals.css";
import { ThemeScript } from "@/components/ThemeScript";
import { ThemeSync } from "@/components/ThemeSync";
import { Footer } from "@/components/Footer";
import { HideOnAdmin } from "@/components/HideOnAdmin";
import { SiteJsonLd } from "@/components/SiteJsonLd";
import { Header } from "@/components/Header";
import { NoticeBar } from "@/components/notices/NoticeBar";
import { VisitBeacon } from "@/components/VisitBeacon";
import { getPinnedNotice } from "@/lib/api";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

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
  // 상대 주소(/opengraph-image.png 등)를 절대 주소로 바꿀 기준
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  // 링크 공유 미리보기 — 이미지는 src/app/opengraph-image.png · twitter-image.png 를 Next 가 자동으로 붙입니다
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "ko_KR",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  // 구글 서치 콘솔 · 네이버 서치어드바이저 소유 확인 (환경 변수가 있을 때만 <meta> 가 나가요)
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NAVER_SITE_VERIFICATION
      ? { "naver-site-verification": process.env.NAVER_SITE_VERIFICATION }
      : undefined,
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pinned = await getPinnedNotice().catch(() => null);
  // 화면 언어 — middleware 가 /en 주소면 "en" 을 알려 줘요 (L-1, #133)
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning className={pretendard.variable}>
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-screen flex-col font-sans">
        {/* React 가 <html> 을 다시 그려 .dark 가 빠져도 저장된 테마로 되살려요 (#190) */}
        <ThemeSync />
        {/* 번역 문구를 화면 컴포넌트(클라이언트)에도 넘겨 줍니다 — 서버의 번역 파일을 그대로 이어받아요 */}
        <NextIntlClientProvider>
        {/* 사이트 정보 구조화 데이터 — AI 검색 · 구글용 (8-8 AEO) */}
        <SiteJsonLd />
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
        {/* 방문자 수 — 화면을 열 때마다 서버에 알림 (관리자 화면 · 목업 제외) */}
        <VisitBeacon />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
